use async_trait::async_trait;
use tokio::fs;
use tokio::task;
use std::path::{Path, PathBuf};
use regex::Regex;

use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};
use crate::core::sys::security::check_folder_security;
use super::provider::VfsProvider;

pub struct LocalProvider;

impl LocalProvider {
    pub fn new() -> Self {
        Self
    }
}

#[async_trait]
impl VfsProvider for LocalProvider {
    fn scheme(&self) -> &'static str {
        "local"
    }

    async fn list_dir(&self, path: &str, sort_key: &str, sort_dir: &str, sort_grouped: bool) -> Result<Vec<DirectoryEntry>, String> {
        let p = PathBuf::from(path);
        
        let path_clone = p.clone();
        let sort_key_clone = sort_key.to_string();
        let sort_dir_clone = sort_dir.to_string();
        let sort_grouped_clone = sort_grouped;

        let entries = task::spawn_blocking(move || -> Result<Vec<DirectoryEntry>, String> {
            if !path_clone.exists() {
                return Err(format!("Path does not exist: {}", path_clone.to_string_lossy()));
            }
            if !path_clone.is_dir() {
                return Err(format!("Path is not a directory: {}", path_clone.to_string_lossy()));
            }

            let mut entries = Vec::new();
            let dir = std::fs::read_dir(&path_clone).map_err(|e| e.to_string())?;

            for entry_res in dir {
                if let Ok(entry) = entry_res {
                    if let Ok(dir_entry) = DirectoryEntry::from_path(&entry.path()) {
                        entries.push(dir_entry);
                    }
                }
            }

            crate::models::sort_entries(&mut entries, &sort_key_clone, &sort_dir_clone, sort_grouped_clone);
            Ok(entries)
        }).await.map_err(|e| e.to_string())??;

        Ok(entries)
    }

    async fn create_folder(&self, path: &str) -> Result<(), String> {
        let folder_path = Path::new(path);
        if let Ok(metadata) = std::fs::symlink_metadata(&folder_path) {
            let (_, is_restricted) = check_folder_security(path, &metadata);
            if is_restricted {
                return Err("Access to this folder is restricted.".into());
            }
        }
        if folder_path.exists() {
            return Err("Folder already exists.".into());
        }
        fs::create_dir(&folder_path).await.map_err(|e| e.to_string())?;
        Ok(())
    }

    async fn create_file(&self, path: &str) -> Result<(), String> {
        let file_path = Path::new(path);
        if let Ok(metadata) = std::fs::symlink_metadata(&file_path) {
            let (_, is_restricted) = check_folder_security(path, &metadata);
            if is_restricted {
                return Err("Access to this folder is restricted.".into());
            }
        }
        if file_path.exists() {
            return Err("File already exists.".into());
        }
        fs::write(&file_path, "").await.map_err(|e| e.to_string())?;
        Ok(())
    }

    async fn rename(&self, old_path: &str, new_name: &str) -> Result<(), String> {
        if let Ok(metadata) = std::fs::symlink_metadata(&old_path) {
            let (_, is_restricted) = check_folder_security(&old_path, &metadata);
            if is_restricted {
                return Err("Cannot rename a restricted file/folder.".into());
            }
        }
        let name_regex = Regex::new(r"^[a-zA-Z0-9 _.-]+$").unwrap();
        if !name_regex.is_match(new_name) {
            return Err("Invalid characters in new name.".into());
        }
        let old_path_obj = match fs::canonicalize(old_path).await {
            Ok(p) => p,
            Err(_) => return Err("Invalid source path".into()),
        };

        let metadata = fs::symlink_metadata(&old_path_obj).await.map_err(|e| e.to_string())?;
        if metadata.file_type().is_symlink() {
            return Err("Operation not allowed on symbolic links.".into());
        }
        let parent = old_path_obj.parent().ok_or("Cannot determine parent directory")?;
        
        let old_ext = old_path_obj.extension().and_then(|e| e.to_str()).unwrap_or("");
        let mut base_name = new_name.to_string();
        if old_path_obj.is_file() && !new_name.contains('.') && !old_ext.is_empty() {
            base_name = format!("{}.{}", new_name, old_ext);
        }

        let mut target_path = parent.join(&base_name);
        
        let mut counter = 2;
        while fs::metadata(&target_path).await.is_ok() {
            let stem = new_name.to_string();
            let final_name = if old_ext.is_empty() {
                format!("{} ({})", stem, counter)
            } else {
                format!("{} ({}).{}", stem, counter, old_ext)
            };
            target_path = parent.join(final_name);
            counter += 1;
        }

        fs::rename(&old_path_obj, &target_path).await.map_err(|e| e.to_string())?;
        Ok(())
    }

    async fn delete(&self, path: &str) -> Result<(), String> {
        if let Ok(metadata) = std::fs::symlink_metadata(path) {
            let (_, is_restricted) = check_folder_security(path, &metadata);
            if is_restricted {
                return Err("Access denied. Restricted path.".into());
            }
        }

        let canonical_path = fs::canonicalize(path).await.map_err(|_| format!("Invalid path: {}", path))?;
        
        let metadata = fs::symlink_metadata(&canonical_path).await.map_err(|e| e.to_string())?;
        if metadata.file_type().is_symlink() {
            return Err("Operation not allowed on symbolic links.".into());
        }
        
        task::spawn_blocking(move || {
            trash::delete(&canonical_path).map_err(|e| e.to_string())
        }).await.map_err(|e| e.to_string())??;
        
        Ok(())
    }

    async fn get_metadata(&self, path: &str) -> Result<ExtendedMetadata, String> {
        let metadata = fs::metadata(path).await.map_err(|e| e.to_string())?;
        let created = metadata.created().ok().map(|t| t.duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_secs());
        let accessed = metadata.accessed().ok().map(|t| t.duration_since(std::time::UNIX_EPOCH).unwrap_or_default().as_secs());
        let is_readonly = metadata.permissions().readonly();

        Ok(ExtendedMetadata {
            created,
            accessed,
            is_readonly,
        })
    }

    async fn calculate_folder_size(&self, path: &str) -> Result<FolderSizeResult, String> {
        let path_obj = PathBuf::from(path);
        
        task::spawn_blocking(move || {
            if !path_obj.exists() || !path_obj.is_dir() {
                return Err("Path is not a valid directory".into());
            }

            let mut file_count = 0;
            let mut folder_count = 0;
            let total = calculate_size_recursive(&path_obj, &mut file_count, &mut folder_count);

            Ok(FolderSizeResult {
                total_bytes: total,
                file_count,
                folder_count,
            })
        }).await.map_err(|e| e.to_string())?
    }

    async fn calculate_file_hash(&self, path: &str, algo: &str) -> Result<String, String> {
        let path_buf = PathBuf::from(path);
        let algo = algo.to_string();

        task::spawn_blocking(move || {
            use sha2::{Digest, Sha256};
            use std::io::Read;
        
            if !path_buf.is_file() {
                return Err("Not a valid file".into());
            }

            let mut file = std::fs::File::open(&path_buf).map_err(|e| e.to_string())?;
            let hash_hex = match algo.to_lowercase().as_str() {
                "md5" => {
                    let mut context = md5::Context::new();
                    let mut buffer = [0; 8192];
                    loop {
                        let count = file.read(&mut buffer).map_err(|e| e.to_string())?;
                        if count == 0 {
                            break;
                        }
                        context.consume(&buffer[..count]);
                    }
                    format!("{:x}", context.compute())
                },
                "sha256" => {
                    let mut hasher = Sha256::new();
                    let mut buffer = [0; 8192];
                    loop {
                        let count = file.read(&mut buffer).map_err(|e| e.to_string())?;
                        if count == 0 {
                            break;
                        }
                        hasher.update(&buffer[..count]);
                    }
                    format!("{:x}", hasher.finalize())
                },
                _ => return Err(format!("Unsupported algorithm: {}", algo))
            };
            Ok(hash_hex)
        }).await.map_err(|e| e.to_string())?
    }

    async fn get_entry(&self, path: &str) -> Result<DirectoryEntry, String> {
        let p = PathBuf::from(path);
        DirectoryEntry::from_path(&p)
    }

    async fn download_file(&self, path: &str) -> Result<Vec<u8>, String> {
        let clean_path = path.replace("local://", "");
        tokio::fs::read(&clean_path).await.map_err(|e| e.to_string())
    }

    async fn upload_file(&self, path: &str, content: Vec<u8>) -> Result<(), String> {
        let clean_path = path.replace("local://", "");
        tokio::fs::write(&clean_path, content).await.map_err(|e| e.to_string())
    }
}

fn calculate_size_recursive(path: &Path, file_count: &mut u64, folder_count: &mut u64) -> u64 {
    let mut size = 0;
    if let Ok(entries) = std::fs::read_dir(path) {
        for entry in entries.flatten() {
            if let Ok(metadata) = entry.metadata() {
                if metadata.is_dir() {
                    *folder_count += 1;
                    size += calculate_size_recursive(&entry.path(), file_count, folder_count);
                } else {
                    *file_count += 1;
                    size += metadata.len();
                }
            }
        }
    }
    size
}
