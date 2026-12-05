use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::error::{AppError, AppResult};
use crate::models::CollectionEntry;

use super::Database;

const MAX_COLLECTIONS: usize = 10;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct LocationRecord {
    pub id: String,
    pub kind: String,
    pub label: String,
    pub hardware_id: Option<String>,
    pub root_uri: String,
    pub last_seen_at: i64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct CollectionItemRecord {
    pub id: String,
    pub collection_id: String,
    pub location_id: String,
    pub location_kind: String,
    pub location_label: String,
    pub relative_path: String,
    pub uri: String,
    pub cached_name: String,
    pub is_dir: bool,
    pub cached_size: u64,
    pub cached_mtime: u64,
    pub content_hash: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct AddCollectionItemInput {
    pub uri: String,
    pub cached_name: Option<String>,
    pub is_dir: Option<bool>,
    pub cached_size: Option<u64>,
    pub cached_mtime: Option<u64>,
}

struct StoredCollectionRow {
    id: String,
    label: String,
    icon: Option<String>,
    color: Option<String>,
}

fn now_unix_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
        .min(i64::MAX as u64) as i64
}

pub(crate) fn normalize_uri(uri: &str) -> String {
    let trimmed = uri.trim();
    if let Some(local_stripped) = trimmed.strip_prefix("local://") {
        local_stripped.to_string()
    } else {
        trimmed.to_string()
    }
}

pub(crate) fn extract_name_from_uri(uri: &str) -> String {
    let normalized = normalize_uri(uri);
    if normalized.is_empty() {
        return "Unknown".to_string();
    }

    if let Some(scheme_pos) = normalized.find("://") {
        let after_scheme = &normalized[(scheme_pos + 3)..];
        let trimmed = after_scheme.trim_end_matches('/');
        if let Some(slash_pos) = trimmed.rfind('/') {
            let segment = &trimmed[(slash_pos + 1)..];
            if !segment.is_empty() {
                return segment.to_string();
            }
        }
        return trimmed.to_string();
    }

    let trimmed = normalized.trim_end_matches(['\\', '/']);
    if trimmed.is_empty() {
        return "/".to_string();
    }

    if trimmed.len() == 2 && trimmed.as_bytes()[1] == b':' {
        return format!("{}\\", trimmed);
    }

    Path::new(trimmed)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| normalized)
}

fn make_item_id(collection_id: &str, normalized_uri: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(collection_id.as_bytes());
    hasher.update(b"|");
    hasher.update(normalized_uri.as_bytes());
    let digest = hasher.finalize();

    let mut hex = String::with_capacity(32);
    for byte in &digest[..16] {
        use std::fmt::Write;
        let _ = write!(hex, "{:02x}", byte);
    }
    hex
}

pub(crate) fn resolve_location_and_relative_path(
    uri: &str,
    now: i64,
) -> (LocationRecord, String, String) {
    let normalized = normalize_uri(uri);

    if let Some(rest) = normalized.strip_prefix("ftp://") {
        let (authority, rel) = match rest.find('/') {
            Some(idx) => (&rest[..idx], rest[(idx + 1)..].trim_start_matches('/')),
            None => (rest, ""),
        };
        let loc = LocationRecord {
            id: format!("ftp:{}", authority.to_lowercase()),
            kind: "ftp".to_string(),
            label: format!("FTP ({})", authority),
            hardware_id: None,
            root_uri: format!("ftp://{}/", authority),
            last_seen_at: now,
        };
        let rel_owned = rel.to_string();
        return (loc, normalized, rel_owned);
    }

    if let Some(rest) = normalized.strip_prefix("device://") {
        let (device_id, rel) = match rest.find('/') {
            Some(idx) => (&rest[..idx], rest[(idx + 1)..].trim_start_matches('/')),
            None => (rest, ""),
        };
        let loc = LocationRecord {
            id: format!("device:{}", device_id),
            kind: "device".to_string(),
            label: format!("Device ({})", device_id),
            hardware_id: Some(device_id.to_string()),
            root_uri: format!("device://{}/", device_id),
            last_seen_at: now,
        };
        let rel_owned = rel.to_string();
        return (loc, normalized, rel_owned);
    }

    // Windows UNC path: \\server\share\...
    if let Some(unc_rest) = normalized.strip_prefix("\\\\") {
        let mut parts = unc_rest.splitn(3, ['\\', '/']);
        let server = parts.next().unwrap_or("");
        let share = parts.next().unwrap_or("");
        let rel = parts.next().unwrap_or("").trim_start_matches(['\\', '/']);
        if !server.is_empty() && !share.is_empty() {
            let loc = LocationRecord {
                id: format!(
                    "local:unc:{}/{}",
                    server.to_lowercase(),
                    share.to_lowercase()
                ),
                kind: "local".to_string(),
                label: format!("Network ({}\\{})", server, share),
                hardware_id: None,
                root_uri: format!("\\\\{}\\{}", server, share),
                last_seen_at: now,
            };
            let rel_owned = rel.to_string();
            return (loc, normalized, rel_owned);
        }
    }

    // Windows drive letter path: C:\... or C:/...
    let bytes = normalized.as_bytes();
    if bytes.len() >= 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        let drive_lower = (bytes[0] as char).to_ascii_lowercase();
        let drive_upper = (bytes[0] as char).to_ascii_uppercase();
        let rel = normalized[2..].trim_start_matches(['\\', '/']).to_string();
        let loc = LocationRecord {
            id: format!("local:{}:", drive_lower),
            kind: "local".to_string(),
            label: format!("Local Disk ({}:)", drive_upper),
            hardware_id: None,
            root_uri: format!("{}:\\", drive_upper),
            last_seen_at: now,
        };
        return (loc, normalized, rel);
    }

    // Unix / POSIX local path
    let rel = normalized.trim_start_matches('/').to_string();
    let loc = LocationRecord {
        id: "local:/".to_string(),
        kind: "local".to_string(),
        label: "Local Disk (/)".to_string(),
        hardware_id: None,
        root_uri: "/".to_string(),
        last_seen_at: now,
    };
    (loc, normalized, rel)
}

fn probe_local_metadata(normalized_uri: &str) -> Option<(String, bool, u64, u64)> {
    if normalized_uri.is_empty() || normalized_uri.contains("://") {
        return None;
    }

    let path = Path::new(normalized_uri);
    let metadata = fs::metadata(path).ok()?;
    let is_dir = metadata.is_dir();
    let name = extract_name_from_uri(normalized_uri);
    let size = if is_dir { 0 } else { metadata.len() };
    let mtime = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);

    Some((name, is_dir, size, mtime))
}

fn upsert_location_tx(conn: &Connection, loc: &LocationRecord) -> AppResult<()> {
    conn.execute(
        "INSERT INTO locations (id, kind, label, hardware_id, root_uri, last_seen_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET
             label = excluded.label,
             root_uri = excluded.root_uri,
             last_seen_at = excluded.last_seen_at",
        params![
            loc.id,
            loc.kind,
            loc.label,
            loc.hardware_id,
            loc.root_uri,
            loc.last_seen_at
        ],
    )?;
    Ok(())
}

fn insert_or_update_item_tx(
    conn: &Connection,
    collection_id: &str,
    input: &AddCollectionItemInput,
    now: i64,
    fallback_is_dir: bool,
) -> AppResult<()> {
    let (loc, normalized_uri, rel_path) = resolve_location_and_relative_path(&input.uri, now);
    if normalized_uri.is_empty() {
        return Ok(());
    }

    upsert_location_tx(conn, &loc)?;

    let probed = if input.cached_name.is_none()
        || input.is_dir.is_none()
        || input.cached_size.is_none()
        || input.cached_mtime.is_none()
    {
        probe_local_metadata(&normalized_uri)
    } else {
        None
    };

    let cached_name = input
        .cached_name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .or_else(|| probed.as_ref().map(|p| p.0.clone()))
        .unwrap_or_else(|| extract_name_from_uri(&normalized_uri));

    let is_dir = input
        .is_dir
        .or_else(|| probed.as_ref().map(|p| p.1))
        .unwrap_or(fallback_is_dir);

    let cached_size = input
        .cached_size
        .or_else(|| probed.as_ref().map(|p| p.2))
        .unwrap_or(0)
        .min(i64::MAX as u64) as i64;

    let cached_mtime = input
        .cached_mtime
        .or_else(|| probed.as_ref().map(|p| p.3))
        .unwrap_or(0)
        .min(i64::MAX as u64) as i64;

    let item_id = make_item_id(collection_id, &normalized_uri);

    conn.execute(
        "INSERT INTO collection_items (
            id, collection_id, location_id, relative_path, uri,
            cached_name, is_dir, cached_size, cached_mtime, content_hash
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, NULL)
        ON CONFLICT(collection_id, uri) DO UPDATE SET
            location_id = excluded.location_id,
            relative_path = excluded.relative_path,
            cached_name = excluded.cached_name,
            is_dir = excluded.is_dir,
            cached_size = excluded.cached_size,
            cached_mtime = excluded.cached_mtime",
        params![
            item_id,
            collection_id,
            loc.id,
            rel_path,
            normalized_uri,
            cached_name,
            if is_dir { 1i64 } else { 0i64 },
            cached_size,
            cached_mtime,
        ],
    )?;

    Ok(())
}

fn list_collections_conn(conn: &Connection) -> AppResult<Vec<CollectionEntry>> {
    let mut col_stmt = conn.prepare(
        "SELECT id, label, icon, color
         FROM collections
         ORDER BY sort_order ASC, created_at ASC",
    )?;
    let cols = col_stmt
        .query_map([], |row| {
            Ok(StoredCollectionRow {
                id: row.get(0)?,
                label: row.get(1)?,
                icon: row.get(2)?,
                color: row.get(3)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    let mut item_stmt = conn.prepare(
        "SELECT collection_id, uri, is_dir
         FROM collection_items
         ORDER BY rowid ASC",
    )?;
    let mut items_by_collection: HashMap<String, Vec<(String, bool)>> = HashMap::new();
    let item_rows = item_stmt.query_map([], |row| {
        let collection_id: String = row.get(0)?;
        let uri: String = row.get(1)?;
        let is_dir: i64 = row.get(2)?;
        Ok((collection_id, uri, is_dir != 0))
    })?;

    for row_res in item_rows {
        let (collection_id, uri, is_dir) = row_res?;
        items_by_collection
            .entry(collection_id)
            .or_default()
            .push((uri, is_dir));
    }

    let result = cols
        .into_iter()
        .map(|col| {
            let items = items_by_collection.remove(&col.id).unwrap_or_default();
            let is_dir = if items.len() == 1 {
                items[0].1
            } else {
                true
            };
            let paths = items.into_iter().map(|(uri, _)| uri).collect();

            CollectionEntry {
                id: col.id,
                paths,
                label: col.label,
                icon: col.icon,
                color: col.color,
                is_dir,
                has_subdirs: is_dir,
            }
        })
        .collect();

    Ok(result)
}

fn sync_collection_items_tx(
    conn: &Connection,
    entry: &CollectionEntry,
    now: i64,
) -> AppResult<()> {
    let mut desired_uris = HashSet::new();
    let mut normalized_paths = Vec::with_capacity(entry.paths.len());

    for raw in &entry.paths {
        let norm = normalize_uri(raw);
        if !norm.is_empty() && desired_uris.insert(norm.clone()) {
            normalized_paths.push(norm);
        }
    }

    // Load existing items so we can delete removed ones and keep unchanged offline metadata intact
    let mut existing_stmt =
        conn.prepare("SELECT uri FROM collection_items WHERE collection_id = ?1")?;
    let existing_uris: Vec<String> = existing_stmt
        .query_map(params![&entry.id], |row| row.get(0))?
        .collect::<Result<Vec<_>, _>>()?;

    let mut existing_set = HashSet::new();
    for existing_uri in existing_uris {
        if !desired_uris.contains(&existing_uri) {
            conn.execute(
                "DELETE FROM collection_items WHERE collection_id = ?1 AND uri = ?2",
                params![&entry.id, &existing_uri],
            )?;
        } else {
            existing_set.insert(existing_uri);
        }
    }

    let fallback_is_dir = if normalized_paths.len() == 1 {
        entry.is_dir
    } else {
        true
    };

    for uri in normalized_paths {
        if !existing_set.contains(&uri) {
            let input = AddCollectionItemInput {
                uri,
                cached_name: None,
                is_dir: None,
                cached_size: None,
                cached_mtime: None,
            };
            insert_or_update_item_tx(conn, &entry.id, &input, now, fallback_is_dir)?;
        }
    }

    Ok(())
}

fn parse_legacy_json(content: &str) -> Option<Vec<CollectionEntry>> {
    if let Ok(cols) = serde_json::from_str::<Vec<CollectionEntry>>(content) {
        return Some(cols);
    }

    let value = serde_json::from_str::<serde_json::Value>(content).ok()?;
    let arr = value.as_array()?;
    let mut migrated = Vec::new();

    for item in arr {
        let Some(obj) = item.as_object() else {
            continue;
        };
        let id = obj
            .get("id")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let label = obj
            .get("label")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        if id.is_empty() || label.is_empty() {
            continue;
        }

        let mut paths = Vec::new();
        if let Some(p) = obj.get("path").and_then(|v| v.as_str()) {
            paths.push(p.to_string());
        } else if let Some(arr) = obj.get("paths").and_then(|v| v.as_array()) {
            for p in arr {
                if let Some(ps) = p.as_str() {
                    paths.push(ps.to_string());
                }
            }
        }

        let icon = obj
            .get("icon")
            .and_then(|v| v.as_str())
            .map(ToString::to_string);
        let color = obj
            .get("color")
            .and_then(|v| v.as_str())
            .map(ToString::to_string);
        let is_dir = obj.get("is_dir").and_then(|v| v.as_bool()).unwrap_or(true);
        let has_subdirs = obj
            .get("has_subdirs")
            .and_then(|v| v.as_bool())
            .unwrap_or(is_dir);

        migrated.push(CollectionEntry {
            id,
            paths,
            label,
            icon,
            color,
            is_dir,
            has_subdirs,
        });
    }

    Some(migrated)
}

impl Database {
    pub fn list_collections(&self) -> AppResult<Vec<CollectionEntry>> {
        self.with_conn(list_collections_conn)
    }

    pub fn get_collection(&self, collection_id: &str) -> AppResult<Option<CollectionEntry>> {
        let collections = self.list_collections()?;
        Ok(collections.into_iter().find(|c| c.id == collection_id))
    }

    pub fn get_collection_items(&self, collection_id: &str) -> AppResult<Vec<CollectionItemRecord>> {
        self.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT
                    ci.id,
                    ci.collection_id,
                    ci.location_id,
                    l.kind,
                    l.label,
                    ci.relative_path,
                    ci.uri,
                    ci.cached_name,
                    ci.is_dir,
                    ci.cached_size,
                    ci.cached_mtime,
                    ci.content_hash
                 FROM collection_items ci
                 INNER JOIN locations l ON l.id = ci.location_id
                 WHERE ci.collection_id = ?1
                 ORDER BY ci.rowid ASC",
            )?;

            let rows = stmt
                .query_map(params![collection_id], |row| {
                    let is_dir: i64 = row.get(8)?;
                    let cached_size: i64 = row.get(9)?;
                    let cached_mtime: i64 = row.get(10)?;
                    Ok(CollectionItemRecord {
                        id: row.get(0)?,
                        collection_id: row.get(1)?,
                        location_id: row.get(2)?,
                        location_kind: row.get(3)?,
                        location_label: row.get(4)?,
                        relative_path: row.get(5)?,
                        uri: row.get(6)?,
                        cached_name: row.get(7)?,
                        is_dir: is_dir != 0,
                        cached_size: cached_size.max(0) as u64,
                        cached_mtime: cached_mtime.max(0) as u64,
                        content_hash: row.get(11)?,
                    })
                })?
                .collect::<Result<Vec<_>, _>>()?;

            Ok(rows)
        })
    }

    pub fn list_locations(&self) -> AppResult<Vec<LocationRecord>> {
        self.with_conn(|conn| {
            let mut stmt = conn.prepare(
                "SELECT id, kind, label, hardware_id, root_uri, last_seen_at
                 FROM locations
                 ORDER BY kind ASC, label ASC",
            )?;
            let rows = stmt
                .query_map([], |row| {
                    Ok(LocationRecord {
                        id: row.get(0)?,
                        kind: row.get(1)?,
                        label: row.get(2)?,
                        hardware_id: row.get(3)?,
                        root_uri: row.get(4)?,
                        last_seen_at: row.get(5)?,
                    })
                })?
                .collect::<Result<Vec<_>, _>>()?;

            Ok(rows)
        })
    }

    pub fn upsert_collection(&self, entry: &CollectionEntry) -> AppResult<Vec<CollectionEntry>> {
        self.with_conn_mut(|conn| {
            let now = now_unix_secs();
            let tx = conn.transaction()?;

            let exists: bool = tx
                .query_row(
                    "SELECT 1 FROM collections WHERE id = ?1",
                    params![&entry.id],
                    |_| Ok(true),
                )
                .optional()?
                .unwrap_or(false);

            if !exists {
                let count: i64 =
                    tx.query_row("SELECT COUNT(*) FROM collections", [], |row| row.get(0))?;
                if count as usize >= MAX_COLLECTIONS {
                    return Err(AppError::Database(format!(
                        "Maximum collection limit reached ({}). Cannot add new collection.",
                        MAX_COLLECTIONS
                    )));
                }

                let next_order: i64 = tx.query_row(
                    "SELECT COALESCE(MAX(sort_order), -1) + 1 FROM collections",
                    [],
                    |row| row.get(0),
                )?;

                tx.execute(
                    "INSERT INTO collections (id, label, icon, color, sort_order, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
                    params![
                        &entry.id,
                        &entry.label,
                        &entry.icon,
                        &entry.color,
                        next_order,
                        now,
                        now
                    ],
                )?;
            } else {
                tx.execute(
                    "UPDATE collections
                     SET label = ?2, icon = ?3, color = ?4, updated_at = ?5
                     WHERE id = ?1",
                    params![&entry.id, &entry.label, &entry.icon, &entry.color, now],
                )?;
            }

            sync_collection_items_tx(&tx, entry, now)?;
            tx.commit()?;

            list_collections_conn(conn)
        })
    }

    pub fn replace_all_collections(&self, entries: &[CollectionEntry]) -> AppResult<()> {
        if entries.len() > MAX_COLLECTIONS {
            return Err(AppError::Database(format!(
                "Maximum collection limit reached ({}).",
                MAX_COLLECTIONS
            )));
        }

        self.with_conn_mut(|conn| {
            let now = now_unix_secs();
            let tx = conn.transaction()?;

            let keep_ids: HashSet<&str> = entries.iter().map(|e| e.id.as_str()).collect();
            let existing_ids: Vec<String> = {
                let mut stmt = tx.prepare("SELECT id FROM collections")?;
                let ids = stmt
                    .query_map([], |row| row.get(0))?
                    .collect::<Result<Vec<_>, _>>()?;
                ids
            };

            for existing_id in existing_ids {
                if !keep_ids.contains(existing_id.as_str()) {
                    tx.execute(
                        "DELETE FROM collections WHERE id = ?1",
                        params![existing_id],
                    )?;
                }
            }

            for (idx, entry) in entries.iter().enumerate() {
                tx.execute(
                    "INSERT INTO collections (id, label, icon, color, sort_order, created_at, updated_at)
                     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
                     ON CONFLICT(id) DO UPDATE SET
                         label = excluded.label,
                         icon = excluded.icon,
                         color = excluded.color,
                         sort_order = excluded.sort_order,
                         updated_at = excluded.updated_at",
                    params![
                        &entry.id,
                        &entry.label,
                        &entry.icon,
                        &entry.color,
                        idx as i64,
                        now,
                        now
                    ],
                )?;

                sync_collection_items_tx(&tx, entry, now)?;
            }

            tx.commit()?;
            Ok(())
        })
    }

    pub fn delete_collection(&self, collection_id: &str) -> AppResult<Vec<CollectionEntry>> {
        self.with_conn_mut(|conn| {
            conn.execute(
                "DELETE FROM collections WHERE id = ?1",
                params![collection_id],
            )?;
            list_collections_conn(conn)
        })
    }

    pub fn add_items_to_collection(
        &self,
        collection_id: &str,
        items: &[AddCollectionItemInput],
    ) -> AppResult<Vec<CollectionEntry>> {
        self.with_conn_mut(|conn| {
            let now = now_unix_secs();
            let tx = conn.transaction()?;

            let exists: bool = tx
                .query_row(
                    "SELECT 1 FROM collections WHERE id = ?1",
                    params![collection_id],
                    |_| Ok(true),
                )
                .optional()?
                .unwrap_or(false);

            if !exists {
                return Err(AppError::Vfs(format!(
                    "Collection not found: {}",
                    collection_id
                )));
            }

            for item in items {
                insert_or_update_item_tx(&tx, collection_id, item, now, false)?;
            }

            tx.execute(
                "UPDATE collections SET updated_at = ?2 WHERE id = ?1",
                params![collection_id, now],
            )?;

            tx.commit()?;
            list_collections_conn(conn)
        })
    }

    pub fn remove_item_from_collection(
        &self,
        collection_id: &str,
        uri: &str,
    ) -> AppResult<Vec<CollectionEntry>> {
        let normalized = normalize_uri(uri);
        self.with_conn_mut(|conn| {
            let now = now_unix_secs();
            let tx = conn.transaction()?;
            tx.execute(
                "DELETE FROM collection_items
                 WHERE collection_id = ?1 AND (uri = ?2 OR uri = ?3)",
                params![collection_id, uri, normalized],
            )?;
            tx.execute(
                "UPDATE collections SET updated_at = ?2 WHERE id = ?1",
                params![collection_id, now],
            )?;
            tx.commit()?;
            list_collections_conn(conn)
        })
    }

    pub fn refresh_item_cache(
        &self,
        item_id: &str,
        location_id: &str,
        name: &str,
        is_dir: bool,
        size: u64,
        mtime: u64,
    ) -> AppResult<()> {
        self.with_conn(|conn| {
            let now = now_unix_secs();
            conn.execute(
                "UPDATE collection_items
                 SET cached_name = ?2, is_dir = ?3, cached_size = ?4, cached_mtime = ?5
                 WHERE id = ?1",
                params![
                    item_id,
                    name,
                    if is_dir { 1i64 } else { 0i64 },
                    size.min(i64::MAX as u64) as i64,
                    mtime.min(i64::MAX as u64) as i64,
                ],
            )?;
            conn.execute(
                "UPDATE locations SET last_seen_at = ?2 WHERE id = ?1",
                params![location_id, now],
            )?;
            Ok(())
        })
    }

    pub fn migrate_from_json_or_defaults(
        &self,
        legacy_json_path: Option<&Path>,
        defaults: Vec<CollectionEntry>,
    ) -> AppResult<()> {
        let already_migrated = self.with_conn(|conn| {
            let flag: Option<String> = conn
                .query_row(
                    "SELECT value FROM schema_meta WHERE key = 'collections_migrated_v1'",
                    [],
                    |row| row.get(0),
                )
                .optional()?;
            Ok(flag.is_some())
        })?;

        if already_migrated {
            return Ok(());
        }

        let mut imported = None;
        if let Some(json_path) = legacy_json_path {
            if json_path.exists() {
                if let Ok(content) = fs::read_to_string(json_path) {
                    if let Some(parsed) = parse_legacy_json(&content) {
                        imported = Some(parsed);
                    }
                }
            }
        }

        match imported {
            Some(mut entries) => {
                if entries.len() > MAX_COLLECTIONS {
                    entries.truncate(MAX_COLLECTIONS);
                }
                self.replace_all_collections(&entries)?;
                if let Some(json_path) = legacy_json_path {
                    let backup_path = json_path.with_extension("json.migrated.bak");
                    let _ = fs::rename(json_path, backup_path);
                }
            }
            None => {
                let count = self.with_conn(|conn| {
                    let c: i64 =
                        conn.query_row("SELECT COUNT(*) FROM collections", [], |row| row.get(0))?;
                    Ok(c)
                })?;
                if count == 0 && !defaults.is_empty() {
                    let mut bounded = defaults;
                    if bounded.len() > MAX_COLLECTIONS {
                        bounded.truncate(MAX_COLLECTIONS);
                    }
                    self.replace_all_collections(&bounded)?;
                }
            }
        }

        self.with_conn(|conn| {
            conn.execute(
                "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('collections_migrated_v1', '1')",
                [],
            )?;
            Ok(())
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_collection(id: &str, label: &str, paths: Vec<&str>) -> CollectionEntry {
        CollectionEntry {
            id: id.to_string(),
            paths: paths.into_iter().map(ToString::to_string).collect(),
            label: label.to_string(),
            icon: Some("/assets/outlined-icons/new-icons/folder-simple-fill.svg".to_string()),
            color: Some("#A855F7".to_string()),
            is_dir: true,
            has_subdirs: true,
        }
    }

    #[test]
    fn schema_initialization_and_default_seeding() {
        let db = Database::open_in_memory().expect("in-memory db");
        let defaults = vec![
            sample_collection("docs", "Documents", vec![r"C:\Users\Test\Documents"]),
            sample_collection("ftp-col", "Server", vec!["ftp://srv1/public/notes.txt"]),
        ];

        db.migrate_from_json_or_defaults(None, defaults)
            .expect("seed defaults");

        let cols = db.list_collections().expect("list collections");
        assert_eq!(cols.len(), 2);
        assert_eq!(cols[0].id, "docs");
        assert_eq!(cols[1].id, "ftp-col");

        let locations = db.list_locations().expect("list locations");
        assert_eq!(locations.len(), 2);
        assert!(locations.iter().any(|l| l.id == "local:c:" && l.kind == "local"));
        assert!(locations.iter().any(|l| l.id == "ftp:srv1" && l.kind == "ftp"));
    }

    #[test]
    fn migrates_legacy_json_and_marks_idempotent() {
        let temp_dir = std::env::temp_dir().join(format!(
            "flux_sqlite_migrate_{}",
            std::process::id()
        ));
        let _ = fs::remove_dir_all(&temp_dir);
        fs::create_dir_all(&temp_dir).expect("create temp dir");

        let json_path = temp_dir.join("collections.json");
        let legacy_json = r##"[
            {
                "id": "legacy-one",
                "path": "D:\\Work\\Project",
                "label": "Work Project",
                "icon": "/assets/icon.svg",
                "color": "#3B82F6",
                "is_dir": true,
                "has_subdirs": true
            }
        ]"##;
        fs::write(&json_path, legacy_json).expect("write legacy json");

        let db = Database::open_in_memory().expect("in-memory db");
        let defaults = vec![sample_collection("docs", "Documents", vec![r"C:\Docs"])];

        db.migrate_from_json_or_defaults(Some(&json_path), defaults.clone())
            .expect("migrate legacy json");

        let cols = db.list_collections().expect("list migrated");
        assert_eq!(cols.len(), 1);
        assert_eq!(cols[0].id, "legacy-one");
        assert_eq!(cols[0].paths, vec![r"D:\Work\Project"]);
        assert_eq!(cols[0].color.as_deref(), Some("#3B82F6"));
        assert!(!json_path.exists());
        assert!(json_path.with_extension("json.migrated.bak").exists());

        // Second run must be idempotent even if DB collections were cleared or changed
        db.delete_collection("legacy-one").expect("delete");
        db.migrate_from_json_or_defaults(Some(&json_path), defaults)
            .expect("second migration call");
        assert_eq!(db.list_collections().expect("still empty").len(), 0);

        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn crud_add_dedup_remove_max_limit_and_cascade_delete() {
        let db = Database::open_in_memory().expect("in-memory db");

        db.upsert_collection(&sample_collection("work", "Work", vec![r"C:\Work"]))
            .expect("create work");

        db.add_items_to_collection(
            "work",
            &[
                AddCollectionItemInput {
                    uri: "local://C:\\Work".to_string(), // duplicates C:\Work after normalization
                    cached_name: Some("Work".to_string()),
                    is_dir: Some(true),
                    cached_size: Some(0),
                    cached_mtime: Some(100),
                },
                AddCollectionItemInput {
                    uri: "ftp://nas/archive/report.pdf".to_string(),
                    cached_name: Some("report.pdf".to_string()),
                    is_dir: Some(false),
                    cached_size: Some(4096),
                    cached_mtime: Some(1_700_000_000),
                },
            ],
        )
        .expect("add items");

        let items = db.get_collection_items("work").expect("get items");
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].uri, r"C:\Work");
        assert_eq!(items[1].location_kind, "ftp");
        assert_eq!(items[1].relative_path, "archive/report.pdf");
        assert_eq!(items[1].cached_size, 4096);

        db.remove_item_from_collection("work", "ftp://nas/archive/report.pdf")
            .expect("remove ftp item");
        assert_eq!(db.get_collection_items("work").expect("items").len(), 1);

        // Enforce max 10 limit
        for i in 2..=10 {
            let id = format!("c{}", i);
            db.upsert_collection(&sample_collection(&id, &id, vec![r"C:\Temp"]))
                .expect("add within limit");
        }
        let err = db
            .upsert_collection(&sample_collection("c11", "c11", vec![r"C:\Temp"]))
            .expect_err("should fail on 11th collection");
        assert!(err.to_string().contains("Maximum collection limit"));

        // Cascade delete removes collection_items
        db.delete_collection("work").expect("delete work");
        assert_eq!(db.get_collection_items("work").expect("cascaded").len(), 0);
    }
}
