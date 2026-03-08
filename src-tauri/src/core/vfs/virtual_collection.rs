use async_trait::async_trait;
use tauri::AppHandle;
use std::path::{Path, PathBuf};

use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};
use crate::commands::collections::read_collections_from_disk;

use super::provider::VfsProvider;

pub struct VirtualCollectionProvider {
    app: AppHandle,
}

impl VirtualCollectionProvider {
    pub fn new(app: AppHandle) -> Self {
        Self { app }
    }

    fn extract_id(&self, path: &str) -> Option<String> {
        if path.starts_with("vfs://collection/") {
            Some(path.replace("vfs://collection/", ""))
        } else {
            None
        }
    }
}

#[async_trait]
impl VfsProvider for VirtualCollectionProvider {
    fn scheme(&self) -> &'static str {
        "vfs" // Odpowiada vfs://
    }

    async fn list_dir(&self, path: &str, sort_key: &str, sort_dir: &str, sort_grouped: bool) -> Result<Vec<DirectoryEntry>, String> {
        let id_opt = self.extract_id(path);
        if id_opt.is_none() {
            return Err(format!("Invalid virtual collection path: {}", path));
        }
        let target_id = id_opt.unwrap();

        let collections = read_collections_from_disk(&self.app)?;
        let col = collections.iter().find(|c| c.id == target_id)
            .ok_or_else(|| format!("Collection not found: {}", target_id))?;

        let mut entries = Vec::new();

        for p in &col.paths {
            let path_buf = PathBuf::from(p);
            if path_buf.exists() {
                // Dla wpisów katalogowych pobieramy właściwości samego katalogu.
                if let Ok(entry) = DirectoryEntry::from_path(&path_buf) {
                    entries.push(entry);
                }
            }
        }

        crate::models::sort_entries(&mut entries, sort_key, sort_dir, sort_grouped);
        
        Ok(entries)
    }

    // Pozostałe operacje zablokowane dla root folderu wirtualnej kolekcji.
    async fn create_folder(&self, _path: &str) -> Result<(), String> {
        Err("Cannot create folder in a virtual collection. Actions on this level are restricted.".to_string())
    }

    async fn create_file(&self, _path: &str) -> Result<(), String> {
        Err("Cannot create file in a virtual collection.".to_string())
    }

    async fn rename(&self, _old_path: &str, _new_name: &str) -> Result<(), String> {
        Err("Cannot rename a virtual collection entry this way.".to_string())
    }

    async fn delete(&self, _path: &str) -> Result<(), String> {
        Err("Cannot delete from virtual collection here.".to_string())
    }

    async fn get_metadata(&self, _path: &str) -> Result<ExtendedMetadata, String> {
        // Zwracamy puste dla głównego widoku
            Ok(ExtendedMetadata { created: None, accessed: None, is_readonly: true })
    }

    async fn calculate_folder_size(&self, _path: &str) -> Result<FolderSizeResult, String> {
        Ok(FolderSizeResult { total_bytes: 0, file_count: 0, folder_count: 0 })
    }

    async fn calculate_file_hash(&self, _path: &str, _algo: &str) -> Result<String, String> {
        Err("Cannot calculate hash of a virtual collection.".to_string())
    }

    async fn get_entry(&self, path: &str) -> Result<DirectoryEntry, String> {
        let id_opt = self.extract_id(path);
        if let Some(target_id) = id_opt {
            let collections = read_collections_from_disk(&self.app)?;
            let col = collections.iter().find(|c| &c.id == &target_id)
                .ok_or_else(|| format!("Collection not found: {}", target_id))?;
            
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
                is_system: false,
                restricted: false,
                has_subdirs: true,
            });
        }
        Err("Invalid virtual collection path".to_string())
    }

    async fn download_file(&self, _path: &str) -> Result<Vec<u8>, String> {
        Err("Cannot download a virtual collection.".to_string())
    }

    async fn upload_file(&self, _path: &str, _content: Vec<u8>) -> Result<(), String> {
        Err("Cannot upload to a virtual collection.".to_string())
    }
}
