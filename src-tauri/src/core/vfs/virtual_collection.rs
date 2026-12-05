use std::path::Path;
use std::sync::Arc;

use async_trait::async_trait;

use crate::core::db::collections_repo::CollectionItemRecord;
use crate::core::db::Database;
use crate::error::{AppError, AppResult};
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};

use super::provider::VfsProvider;

pub struct VirtualCollectionProvider {
    db: Arc<Database>,
}

impl VirtualCollectionProvider {
    pub fn new(db: Arc<Database>) -> Self {
        Self { db }
    }

    fn extract_id(&self, path: &str) -> Option<String> {
        path.strip_prefix("vfs://collection/")
            .map(|id| id.trim_end_matches('/').to_string())
            .filter(|id| !id.is_empty())
    }
}

fn build_cached_entry(
    item: &CollectionItemRecord,
    permissions: &str,
    offline: bool,
    restricted: bool,
    has_subdirs: bool,
) -> DirectoryEntry {
    let name = item.cached_name.clone();
    let ext = if item.is_dir {
        String::new()
    } else {
        Path::new(&name)
            .extension()
            .map(|e| e.to_string_lossy().to_lowercase())
            .unwrap_or_default()
    };

    let name_no_ext = if item.is_dir {
        name.clone()
    } else if let Some(pos) = name.rfind('.') {
        if pos > 0 {
            name[..pos].to_owned()
        } else {
            name.clone()
        }
    } else {
        name.clone()
    };

    DirectoryEntry {
        name,
        name_no_ext,
        ext,
        path: item.uri.clone(),
        is_dir: item.is_dir,
        size: item.cached_size,
        formatted_size: if item.is_dir {
            String::new()
        } else {
            DirectoryEntry::format_size(item.cached_size)
        },
        modified: item.cached_mtime,
        formatted_date: if item.cached_mtime > 0 {
            DirectoryEntry::format_date(item.cached_mtime)
        } else {
            String::new()
        },
        created: 0,
        formatted_created: "N/A".to_string(),
        owner: item.location_label.clone(),
        permissions: permissions.to_string(),
        is_system: false,
        restricted,
        offline,
        has_subdirs,
    }
}

#[async_trait]
impl VfsProvider for VirtualCollectionProvider {
    fn scheme(&self) -> &'static str {
        "vfs" // Odpowiada vfs://
    }

    async fn list_dir(
        &self,
        path: &str,
        sort_key: &str,
        sort_dir: &str,
        sort_grouped: bool,
    ) -> AppResult<tokio::sync::mpsc::Receiver<AppResult<Vec<DirectoryEntry>>>> {
        let (tx, rx) = tokio::sync::mpsc::channel(10);
        let target_id = match self.extract_id(path) {
            Some(id) => id,
            None => {
                let _ = tx.try_send(Err(AppError::Vfs(format!(
                    "Invalid virtual collection path: {}",
                    path
                ))));
                return Ok(rx);
            }
        };

        self.db
            .get_collection(&target_id)?
            .ok_or_else(|| AppError::Vfs(format!("Collection not found: {}", target_id)))?;
        let items = self.db.get_collection_items(&target_id)?;

        let db = self.db.clone();
        let sort_key_owned = sort_key.to_string();
        let sort_dir_owned = sort_dir.to_string();

        tokio::spawn(async move {
            let mut entries = tokio::task::spawn_blocking(move || {
                let mut resolved = Vec::with_capacity(items.len());
                for item in items {
                    match item.location_kind.as_str() {
                        "local" | "removable" => {
                            let clean_path = item.uri.strip_prefix("local://").unwrap_or(&item.uri);
                            match DirectoryEntry::from_path(Path::new(clean_path)) {
                                Ok(entry) => {
                                    if entry.name != item.cached_name
                                        || entry.size != item.cached_size
                                        || entry.modified != item.cached_mtime
                                        || entry.is_dir != item.is_dir
                                    {
                                        let _ = db.refresh_item_cache(
                                            &item.id,
                                            &item.location_id,
                                            &entry.name,
                                            entry.is_dir,
                                            entry.size,
                                            entry.modified,
                                        );
                                    }
                                    resolved.push(entry);
                                }
                                Err(_) => {
                                    resolved.push(build_cached_entry(
                                        &item, "Offline", true, true, false,
                                    ));
                                }
                            }
                        }
                        "ftp" => {
                            resolved.push(build_cached_entry(
                                &item,
                                "FTP",
                                false,
                                false,
                                item.is_dir,
                            ));
                        }
                        _ => {
                            resolved.push(build_cached_entry(&item, "Offline", true, true, false));
                        }
                    }
                }
                resolved
            })
            .await
            .unwrap_or_default();

            crate::models::sort_entries(
                &mut entries,
                &sort_key_owned,
                &sort_dir_owned,
                sort_grouped,
            );
            for chunk in entries.chunks(200) {
                if tx.send(Ok(chunk.to_vec())).await.is_err() {
                    break;
                }
            }
        });

        Ok(rx)
    }

    // Pozostałe operacje zablokowane dla root folderu wirtualnej kolekcji.
    async fn create_folder(&self, _path: &str) -> AppResult<String> {
        Err(AppError::Vfs(
            "Cannot create folder in a virtual collection. Actions on this level are restricted."
                .to_string(),
        ))
    }

    async fn create_file(&self, _path: &str) -> AppResult<String> {
        Err(AppError::Vfs(
            "Cannot create file in a virtual collection.".to_string(),
        ))
    }

    async fn rename(&self, _old_path: &str, _new_name: &str) -> AppResult<()> {
        Err(AppError::Vfs(
            "Cannot rename a virtual collection entry this way.".to_string(),
        ))
    }

    async fn delete(&self, _path: &str) -> AppResult<()> {
        Err(AppError::Vfs(
            "Cannot delete from virtual collection here.".to_string(),
        ))
    }

    async fn get_metadata(&self, _path: &str) -> AppResult<ExtendedMetadata> {
        Ok(ExtendedMetadata {
            created: None,
            accessed: None,
            is_readonly: true,
        })
    }

    async fn calculate_folder_size(&self, _path: &str) -> AppResult<FolderSizeResult> {
        Ok(FolderSizeResult {
            total_bytes: 0,
            file_count: 0,
            folder_count: 0,
        })
    }

    async fn calculate_file_hash(&self, _path: &str, _algo: &str) -> AppResult<String> {
        Err(AppError::Vfs(
            "Cannot calculate hash of a virtual collection.".to_string(),
        ))
    }

    async fn get_entry(&self, path: &str) -> AppResult<DirectoryEntry> {
        let id_opt = self.extract_id(path);
        if let Some(target_id) = id_opt {
            let col = self
                .db
                .get_collection(&target_id)?
                .ok_or_else(|| AppError::Vfs(format!("Collection not found: {}", target_id)))?;

            return Ok(DirectoryEntry {
                name: col.label.clone(),
                name_no_ext: col.label.clone(),
                ext: "collection".to_string(),
                path: path.to_string(),
                is_dir: true,
                size: 0,
                formatted_size: "".to_string(),
                modified: 0,
                formatted_date: "".to_string(),
                created: 0,
                formatted_created: "N/A".to_string(),
                owner: "N/A".to_string(),
                permissions: "N/A".to_string(),
                is_system: false,
                restricted: false,
                offline: false,
                has_subdirs: true,
            });
        }
        Err(AppError::Vfs("Invalid virtual collection path".to_string()))
    }

    async fn download_file(&self, _path: &str) -> AppResult<Vec<u8>> {
        Err(AppError::Vfs(
            "Cannot download a virtual collection.".to_string(),
        ))
    }

    async fn upload_file(&self, _path: &str, _content: Vec<u8>) -> AppResult<()> {
        Err(AppError::Vfs(
            "Cannot upload to a virtual collection.".to_string(),
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::core::db::collections_repo::AddCollectionItemInput;
    use crate::models::CollectionEntry;

    #[tokio::test]
    async fn list_dir_handles_online_offline_and_ftp_entries() {
        let temp_dir = std::env::temp_dir().join(format!("flux_vfs_col_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&temp_dir);
        std::fs::create_dir_all(&temp_dir).expect("create temp dir");

        let online_file = temp_dir.join("hello.txt");
        std::fs::write(&online_file, b"flux-test").expect("write temp file");
        let missing_file = temp_dir.join("unplugged_drive_note.md");

        let db = Arc::new(Database::open_in_memory().expect("in-memory db"));
        db.upsert_collection(&CollectionEntry {
            id: "mixed".to_string(),
            paths: vec![],
            label: "Mixed".to_string(),
            icon: None,
            color: None,
            is_dir: true,
            has_subdirs: true,
        })
        .expect("create collection");

        db.add_items_to_collection(
            "mixed",
            &[
                AddCollectionItemInput {
                    uri: online_file.to_string_lossy().into_owned(),
                    cached_name: None,
                    is_dir: None,
                    cached_size: None,
                    cached_mtime: None,
                },
                AddCollectionItemInput {
                    uri: missing_file.to_string_lossy().into_owned(),
                    cached_name: Some("unplugged_drive_note.md".to_string()),
                    is_dir: Some(false),
                    cached_size: Some(2048),
                    cached_mtime: Some(1_700_000_000),
                },
                AddCollectionItemInput {
                    uri: "ftp://conn-1/docs/spec.pdf".to_string(),
                    cached_name: Some("spec.pdf".to_string()),
                    is_dir: Some(false),
                    cached_size: Some(8192),
                    cached_mtime: Some(1_700_000_100),
                },
            ],
        )
        .expect("add items");

        let provider = VirtualCollectionProvider::new(db);
        let mut rx = provider
            .list_dir("vfs://collection/mixed", "name", "asc", true)
            .await
            .expect("list_dir");

        let mut collected = Vec::new();
        while let Some(chunk_res) = rx.recv().await {
            collected.extend(chunk_res.expect("chunk ok"));
        }

        assert_eq!(collected.len(), 3);

        let online_entry = collected
            .iter()
            .find(|e| e.name == "hello.txt")
            .expect("online file");
        assert!(!online_entry.offline);
        assert_eq!(online_entry.size, 9);

        let offline_entry = collected
            .iter()
            .find(|e| e.name == "unplugged_drive_note.md")
            .expect("offline fallback entry");
        assert!(offline_entry.offline);
        assert!(offline_entry.restricted);
        assert_eq!(offline_entry.permissions, "Offline");
        assert_eq!(offline_entry.size, 2048);

        let ftp_entry = collected
            .iter()
            .find(|e| e.name == "spec.pdf")
            .expect("ftp entry");
        assert!(!ftp_entry.offline);
        assert!(!ftp_entry.restricted);
        assert_eq!(ftp_entry.permissions, "FTP");
        assert_eq!(ftp_entry.size, 8192);

        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
