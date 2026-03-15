use async_trait::async_trait;
use std::path::PathBuf;
use tauri::AppHandle;

use crate::commands::collections::read_collections_from_disk;
use crate::error::{AppError, AppResult};
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};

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

        let collections = read_collections_from_disk(&self.app)?;
        let col = collections
            .iter()
            .find(|c| c.id == target_id)
            .ok_or_else(|| AppError::Vfs(format!("Collection not found: {}", target_id)))?;

        let mut entries = Vec::new();
        for p in &col.paths {
            let path_buf = PathBuf::from(p);
            if path_buf.exists() {
                if let Ok(entry) = DirectoryEntry::from_path(&path_buf) {
                    entries.push(entry);
                }
            }
        }

        let sort_key_owned = sort_key.to_string();
        let sort_dir_owned = sort_dir.to_string();

        tokio::spawn(async move {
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
        // Zwracamy puste dla głównego widoku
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
            let collections = read_collections_from_disk(&self.app)?;
            let col = collections
                .iter()
                .find(|c| c.id == target_id)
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
