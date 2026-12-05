pub mod connections;

use crate::core::sys::security::check_folder_security;
use chrono::{DateTime, Local};
use serde::{Deserialize, Serialize};
use std::fs;

#[derive(Serialize, Clone, PartialEq)]
pub struct DiskInfo {
    pub name: String,
    pub mount_point: String,
    pub short_label: String,
    pub total_space: u64,
    pub available_space: u64,
    pub removable: bool,
    pub file_system: String,
    pub is_read_only: bool,
}

#[derive(serde::Serialize, Clone)]

pub struct DirectoryEntry {
    pub name: String,
    pub name_no_ext: String,
    pub ext: String,
    pub path: String,
    pub is_dir: bool,
    pub size: u64,
    pub formatted_size: String,
    pub modified: u64,
    pub formatted_date: String,
    pub created: u64,
    pub formatted_created: String,
    pub owner: String,
    pub permissions: String,
    pub is_system: bool,
    pub restricted: bool,
    pub offline: bool,
    pub has_subdirs: bool,
}

impl DirectoryEntry {
    pub fn from_path(path: &std::path::Path) -> Result<Self, String> {
        let metadata = fs::metadata(path).map_err(|e| e.to_string())?;
        Self::from_path_and_metadata(path, metadata)
    }

    /// Builds a `DirectoryEntry` directly from a `std::fs::DirEntry` to reuse directory enumeration metadata on Windows.
    pub fn from_dir_entry(entry: &fs::DirEntry) -> Result<Self, String> {
        let metadata = entry.metadata().map_err(|e| e.to_string())?;
        Self::from_path_and_metadata(&entry.path(), metadata)
    }

    fn from_path_and_metadata(path: &std::path::Path, metadata: fs::Metadata) -> Result<Self, String> {
        let is_dir = metadata.is_dir();
        let mut file_name = path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default();

        // Root directories (e.g. "C:\") return None for file_name(),
        // so we use the path itself as a fallback.
        if file_name.is_empty() {
            file_name = path.to_string_lossy().into_owned();
        }

        // Directories should not have extensions in the UI
        let ext = if is_dir {
            String::new()
        } else {
            path.extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default()
        };

        // If it's a directory, we don't want to strip anything.
        // If it's a file, we strip the extension if it exists.
        let name_no_ext = if is_dir {
            file_name.clone()
        } else if let Some(pos) = file_name.rfind('.') {
            if pos > 0 {
                file_name[..pos].to_owned()
            } else {
                file_name.clone()
            }
        } else {
            file_name.clone()
        };

        let modified = metadata
            .modified()
            .map_err(|e| e.to_string())?
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        let created = metadata
            .created()
            .unwrap_or(metadata.modified().unwrap_or(std::time::SystemTime::now()))
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();

        let full_path = path.to_string_lossy().into_owned();
        let (is_system, restricted) = check_folder_security(&full_path, &metadata);

        // Performance: has_subdirs defaults to true for directories.
        // Evaluating this lazily avoids opening every subdirectory (N+1 I/O penalty),
        // which is critical for HDD, SMB, and FTP performance.
        let has_subdirs = is_dir;

        let formatted_size = if is_dir {
            String::new()
        } else {
            Self::format_size(metadata.len())
        };
        let formatted_date = Self::format_date(modified);
        let formatted_created = Self::format_date(created);

        // Permissions and Owner (platform specific)
        let permissions: String;
        let owner: String;

        #[cfg(windows)]
        {
            use crate::core::sys::windows_fs;
            use std::os::windows::fs::MetadataExt;
            permissions = windows_fs::format_file_attributes(metadata.file_attributes());
            owner = String::new();
        }

        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            use std::os::unix::fs::MetadataExt;
            let mode = metadata.permissions().mode();
            permissions = format!(
                "{}{}{}{}{}{}{}{}{}",
                if mode & 0o400 != 0 { 'r' } else { '-' },
                if mode & 0o200 != 0 { 'w' } else { '-' },
                if mode & 0o100 != 0 { 'x' } else { '-' },
                if mode & 0o040 != 0 { 'r' } else { '-' },
                if mode & 0o020 != 0 { 'w' } else { '-' },
                if mode & 0o010 != 0 { 'x' } else { '-' },
                if mode & 0o004 != 0 { 'r' } else { '-' },
                if mode & 0o002 != 0 { 'w' } else { '-' },
                if mode & 0o001 != 0 { 'x' } else { '-' }
            );
            // On Unix, try to get username if possible, otherwise UID
            owner = metadata.uid().to_string();
        }

        #[cfg(not(any(windows, unix)))]
        {
            permissions = "N/A".to_string();
            owner = "N/A".to_string();
        }

        Ok(Self {
            name: file_name,
            name_no_ext,
            ext,
            path: full_path,
            is_dir,
            size: metadata.len(),
            formatted_size,
            modified,
            formatted_date,
            created,
            formatted_created,
            owner,
            permissions,
            is_system,
            restricted,
            offline: false,
            has_subdirs,
        })
    }

    /// Optimized size formatter using integer division (no floating-point log).
    pub fn format_size(size: u64) -> String {
        if size == 0 {
            return "0 B".to_owned();
        }

        const UNITS: [&str; 5] = ["B", "KB", "MB", "GB", "TB"];
        let mut val = size as f64;
        let mut idx = 0;
        while val >= 1024.0 && idx < UNITS.len() - 1 {
            val /= 1024.0;
            idx += 1;
        }

        if idx == 0 {
            // Bytes - no decimal
            format!("{} B", size)
        } else {
            format!("{:.1} {}", val, UNITS[idx])
        }
    }

    /// Optimized date formatter with cached UTC offset per thread.
    pub fn format_date(seconds: u64) -> String {
        use chrono::{Datelike, FixedOffset, TimeZone};
        use std::cell::Cell;

        // Cache the local UTC offset once per thread to avoid repeated OS calls
        thread_local! {
            static CACHED_OFFSET: Cell<i32> = Cell::new({
                let local_now: DateTime<Local> = Local::now();
                local_now.offset().local_minus_utc()
            });
        }

        let offset_secs = CACHED_OFFSET.with(|c| c.get());
        let offset =
            FixedOffset::east_opt(offset_secs).unwrap_or_else(|| FixedOffset::east_opt(0).unwrap());
        let dt = offset
            .timestamp_opt(seconds as i64, 0)
            .single()
            .unwrap_or_else(|| offset.timestamp_opt(0, 0).unwrap());

        format!("{:02}-{:02}-{:04}", dt.day(), dt.month(), dt.year())
    }
}

#[derive(Serialize, Clone)]
pub struct DirectoryChangedPayload {
    pub panel_id: String,
    pub path: String,
    pub entries: Vec<DirectoryEntry>,
    pub available_space: Option<u64>,
    pub sequence_id: u64,
    pub error: Option<String>,
}

#[derive(Serialize, Clone)]
pub struct DirectoryChunkPayload {
    pub panel_id: String,
    pub path: String,
    pub chunk: Vec<DirectoryEntry>,
    pub available_space: Option<u64>,
    pub sequence_id: u64,
    pub is_first: bool,
    pub is_last: bool,
    pub error: Option<String>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct CollectionEntry {
    pub id: String,
    pub paths: Vec<String>,
    pub label: String,
    pub icon: Option<String>,
    pub color: Option<String>,
    pub is_dir: bool,
    pub has_subdirs: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct ExtendedMetadata {
    pub created: Option<u64>,
    pub accessed: Option<u64>,
    pub is_readonly: bool,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct FolderSizeResult {
    pub total_bytes: u64,
    pub file_count: u64,
    pub folder_count: u64,
}

#[inline]
fn cmp_ignore_ascii_case(a: &str, b: &str) -> std::cmp::Ordering {
    let mut a_bytes = a.bytes().map(|c| c.to_ascii_lowercase());
    let mut b_bytes = b.bytes().map(|c| c.to_ascii_lowercase());
    loop {
        match (a_bytes.next(), b_bytes.next()) {
            (Some(ac), Some(bc)) => {
                let ord = ac.cmp(&bc);
                if ord != std::cmp::Ordering::Equal {
                    return ord;
                }
            }
            (None, Some(_)) => return std::cmp::Ordering::Less,
            (Some(_), None) => return std::cmp::Ordering::Greater,
            (None, None) => return std::cmp::Ordering::Equal,
        }
    }
}

pub fn sort_entries(
    entries: &mut [DirectoryEntry],
    sort_key: &str,
    sort_dir: &str,
    sort_grouped: bool,
) {
    let desc = sort_dir == "desc";
    entries.sort_by(|a, b| {
        if sort_grouped {
            match b.is_dir.cmp(&a.is_dir) {
                std::cmp::Ordering::Equal => {}
                other => return other,
            }
        }

        let cmp = match sort_key {
            "name" => cmp_ignore_ascii_case(&a.name, &b.name),
            "type" => cmp_ignore_ascii_case(&a.ext, &b.ext),
            "size" => a.size.cmp(&b.size),
            "modified" => a.modified.cmp(&b.modified),
            "created" => a.created.cmp(&b.created),
            "owner" => cmp_ignore_ascii_case(&a.owner, &b.owner),
            "permissions" => a.permissions.cmp(&b.permissions),
            _ => cmp_ignore_ascii_case(&a.name, &b.name),
        };

        if desc {
            cmp.reverse()
        } else {
            cmp
        }
    });
}
