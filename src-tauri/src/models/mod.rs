pub mod connections;

use serde::{Serialize, Deserialize};
use chrono::{DateTime, Local};
use std::fs;
use crate::core::sys::security::check_folder_security;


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
    pub is_system: bool,
    pub restricted: bool,
    pub has_subdirs: bool,
}

impl DirectoryEntry {
    pub fn from_path(path: &std::path::Path) -> Result<Self, String> {
        let metadata = fs::metadata(path).map_err(|e| e.to_string())?;
        let mut file_name = path.file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_default();
        
        // Root directories (e.g. "C:\") return None for file_name(), 
        // so we use the path itself as a fallback.
        if file_name.is_empty() {
            file_name = path.to_string_lossy().to_string();
        }
        
        let ext = path.extension()
            .map(|e| e.to_string_lossy().to_string())
            .unwrap_or_default();

        let name_no_ext = if let Some(pos) = file_name.rfind('.') {
            if pos > 0 { file_name[..pos].to_string() } else { file_name.clone() }
        } else {
            file_name.clone()
        };

        let modified = metadata.modified()
            .map_err(|e| e.to_string())?
            .duration_since(std::time::UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_secs();

        let full_path = path.to_string_lossy().to_string();
        let is_dir = metadata.is_dir();
        let (is_system, restricted) = check_folder_security(&full_path, &metadata);

        let has_subdirs = if is_dir {
            match fs::read_dir(path) {
                Ok(mut iter) => iter.any(|e_res| {
                    if let Ok(e) = e_res {
                        if let Ok(ft) = e.file_type() {
                            return ft.is_dir();
                        }
                    }
                    false
                }),
                Err(_) => false,
            }
        } else {
            false
        };

        let formatted_size = if is_dir { "".to_string() } else { Self::format_size(metadata.len()) };
        let formatted_date = Self::format_date(modified);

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
            is_system,
            restricted,
            has_subdirs,
        })
    }

    pub fn format_size(size: u64) -> String {
        if size == 0 { return "0 B".to_string(); }
        let units = ["B", "KB", "MB", "GB", "TB"];
        let i = ((size as f64).ln() / (1024.0f64).ln()).floor() as usize;
        if i >= units.len() { return format!("{} B", size); }
        format!("{:.1} {}", size as f64 / 1024.0f64.powi(i as i32), units[i])
    }

    pub fn format_date(seconds: u64) -> String {
        let st = std::time::UNIX_EPOCH + std::time::Duration::from_secs(seconds);
        let dt: DateTime<Local> = st.into();
        dt.format("%d-%m-%Y").to_string()
    }
}



#[derive(Serialize, Clone)]
pub struct DirectoryChangedPayload {
    pub panel_id: String,
    pub path: String,
    pub entries: Vec<DirectoryEntry>,
    pub available_space: Option<u64>,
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

pub fn sort_entries(entries: &mut [DirectoryEntry], sort_key: &str, sort_dir: &str, sort_grouped: bool) {
    entries.sort_by(|a, b| {
        if sort_grouped {
            match a.is_dir.cmp(&b.is_dir).reverse() {
                std::cmp::Ordering::Equal => {
                    let cmp = match sort_key {
                        "name" => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
                        "type" => a.ext.to_lowercase().cmp(&b.ext.to_lowercase()),
                        "size" => a.size.cmp(&b.size),
                        "modified" => a.modified.cmp(&b.modified),
                        _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
                    };
                    if sort_dir == "desc" {
                        cmp.reverse()
                    } else {
                        cmp
                    }
                },
                other => other,
            }
        } else {
            let cmp = match sort_key {
                "name" => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
                "type" => a.ext.to_lowercase().cmp(&b.ext.to_lowercase()),
                "size" => a.size.cmp(&b.size),
                "modified" => a.modified.cmp(&b.modified),
                _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
            };
            if sort_dir == "desc" {
                cmp.reverse()
            } else {
                cmp
            }
        }
    });
}

