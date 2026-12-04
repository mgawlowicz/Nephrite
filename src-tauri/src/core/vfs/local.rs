use async_trait::async_trait;
use rayon::prelude::{ParallelBridge, ParallelIterator};
use regex::Regex;
use std::path::{Path, PathBuf};
use tokio::task;

use super::provider::VfsProvider;
use crate::error::{AppError, AppResult};
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};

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

    async fn list_dir(
        &self,
        path: &str,
        sort_key: &str,
        sort_dir: &str,
        sort_grouped: bool,
    ) -> AppResult<tokio::sync::mpsc::Receiver<AppResult<Vec<DirectoryEntry>>>> {
        let clean_path = path.replace("local://", "");
        let p = PathBuf::from(clean_path);

        let path_clone = p.clone();
        let sort_key_clone = sort_key.to_string();
        let sort_dir_clone = sort_dir.to_string();
        let sort_grouped_clone = sort_grouped;

        let (tx, rx) = tokio::sync::mpsc::channel(10); // bufor na 10 paczek

        task::spawn_blocking(move || {
            if !path_clone.exists() {
                let _ = tx.blocking_send(Err(AppError::Vfs(format!(
                    "Path does not exist: {}",
                    path_clone.to_string_lossy()
                ))));
                return;
            }
            if !path_clone.is_dir() {
                let _ = tx.blocking_send(Err(AppError::Vfs(format!(
                    "Path is not a directory: {}",
                    path_clone.to_string_lossy()
                ))));
                return;
            }

            let mut entries = Vec::new();

            let dir_res = std::fs::read_dir(&path_clone);
            if let Err(e) = dir_res {
                let _ = tx.blocking_send(Err(AppError::Io(e)));
                return;
            }

            for entry_res in dir_res.unwrap().flatten() {
                if let Ok(dir_entry) = DirectoryEntry::from_path(&entry_res.path()) {
                    entries.push(dir_entry);
                }
            }

            crate::models::sort_entries(
                &mut entries,
                &sort_key_clone,
                &sort_dir_clone,
                sort_grouped_clone,
            );

            // Streaming chunks of 200 items (approx 50 KB JSON per payload)
            // to eliminate Tauri IPC Memory spike and OOM on huge directories
            for chunk in entries.chunks(200) {
                if tx.blocking_send(Ok(chunk.to_vec())).is_err() {
                    break; // receiver dropped (UI closed panel)
                }
            }
        });

        Ok(rx)
    }

    async fn create_folder(&self, path: &str) -> AppResult<String> {
        let clean_path = path.replace("local://", "");
        let path_obj = clean_path.to_string();
        let actual_path = task::spawn_blocking(move || -> AppResult<String> {
            let folder_path = Path::new(&path_obj);
            let parent = folder_path.parent().ok_or(AppError::Vfs("Cannot determine parent directory".to_string()))?;
            let stem = folder_path.file_stem().and_then(|s| s.to_str()).unwrap_or("New Folder");
            
            let target_path = crate::core::utils::naming::generate_unique_path(parent, stem, "");
            
            std::fs::create_dir(&target_path).map_err(|e| {
                if e.kind() == std::io::ErrorKind::AlreadyExists {
                    AppError::Vfs("Folder already exists.".to_string())
                } else if e.kind() == std::io::ErrorKind::PermissionDenied {
                    AppError::Vfs("Access to this folder is restricted.".to_string())
                } else {
                    AppError::Io(e)
                }
            })?;
            
            Ok(target_path.to_string_lossy().to_string())
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))??;
        
        let scheme = if path.starts_with("local://") { "local://" } else { "" };
        Ok(format!("{}{}", scheme, actual_path))
    }

    async fn create_file(&self, path: &str) -> AppResult<String> {
        let clean_path = path.replace("local://", "");
        let path_obj = clean_path.to_string();
        let actual_path = task::spawn_blocking(move || -> AppResult<String> {
            let file_path = Path::new(&path_obj);
            let parent = file_path.parent().ok_or(AppError::Vfs("Cannot determine parent directory".to_string()))?;
            let stem = file_path.file_stem().and_then(|s| s.to_str()).unwrap_or("New File");
            let ext = file_path.extension().and_then(|e| e.to_str()).unwrap_or("");
            
            let target_path = crate::core::utils::naming::generate_unique_path(parent, stem, ext);
            
            std::fs::OpenOptions::new()
                .write(true)
                .create_new(true)
                .open(&target_path)
                .map_err(|e| {
                    if e.kind() == std::io::ErrorKind::AlreadyExists {
                        AppError::Vfs("File already exists.".to_string())
                    } else if e.kind() == std::io::ErrorKind::PermissionDenied {
                        AppError::Vfs("Access to this file is restricted.".to_string())
                    } else {
                        AppError::Io(e)
                    }
                })?;
                
            Ok(target_path.to_string_lossy().to_string())
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))??;

        let scheme = if path.starts_with("local://") { "local://" } else { "" };
        Ok(format!("{}{}", scheme, actual_path))
    }

    async fn rename(&self, old_path: &str, new_name: &str) -> AppResult<()> {
        let clean_old_path = old_path.replace("local://", "");
        let old_path_str = clean_old_path.to_string();
        let new_name_str = new_name.to_string();

        task::spawn_blocking(move || -> AppResult<()> {
            let old_path_obj = Path::new(&old_path_str);
            let metadata = std::fs::symlink_metadata(old_path_obj).map_err(AppError::Io)?;
            if metadata.file_type().is_symlink() {
                return Err(AppError::Vfs("Operation not allowed on symbolic links.".to_string()));
            }

            let parent = old_path_obj.parent().ok_or(AppError::Vfs("Cannot determine parent directory".to_string()))?;
            let old_ext = old_path_obj.extension().and_then(|e| e.to_str()).unwrap_or("");
            let old_stem = old_path_obj.file_stem().and_then(|s| s.to_str()).unwrap_or("");
            
            // Check if name actually changed (case-insensitive on Windows)
            #[cfg(target_os = "windows")]
            let name_changed = old_stem.to_lowercase() != new_name_str.to_lowercase();
            #[cfg(not(target_os = "windows"))]
            let name_changed = old_stem != new_name_str;

            if !name_changed {
                return Ok(());
            }

            static NAME_REGEX: std::sync::LazyLock<Regex> = std::sync::LazyLock::new(|| {
                Regex::new(r"^[a-zA-Z0-9 _.[\]()!@#%={}+,-]+$").expect("invalid name regex")
            });
            if !NAME_REGEX.is_match(&new_name_str) {
                return Err(AppError::Vfs("Invalid characters in new name.".to_string()));
            }
            
            let target_path = crate::core::utils::naming::generate_unique_path(parent, &new_name_str, old_ext);

            std::fs::rename(old_path_obj, target_path).map_err(AppError::Io)
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))??;

        Ok(())
    }

    async fn delete(&self, path: &str) -> AppResult<()> {
        let clean_path = path.replace("local://", "");
        let path_obj = clean_path.to_string();
        task::spawn_blocking(move || -> AppResult<()> {
            let target_path = Path::new(&path_obj);
            
            let metadata = std::fs::symlink_metadata(target_path).map_err(AppError::Io)?;
            if metadata.file_type().is_symlink() {
                // For safety, symbolic links are removed directly rather than trusting trash implementations
                // to correctly avoid following links.
                std::fs::remove_file(target_path).map_err(AppError::Io)?;
                return Ok(());
            }

            trash::delete(target_path).map_err(|e| AppError::Other(e.to_string()))
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))??;

        Ok(())
    }

    async fn get_metadata(&self, path: &str) -> AppResult<ExtendedMetadata> {
        let clean_path = path.replace("local://", "");
        let path_obj = clean_path.to_string();
        task::spawn_blocking(move || -> AppResult<ExtendedMetadata> {
            let metadata = std::fs::metadata(&path_obj).map_err(AppError::Io)?;
            let created = metadata.created().ok().map(|t| {
                t.duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_secs()
            });
            let accessed = metadata.accessed().ok().map(|t| {
                t.duration_since(std::time::UNIX_EPOCH)
                    .unwrap_or_default()
                    .as_secs()
            });
            let is_readonly = metadata.permissions().readonly();

            Ok(ExtendedMetadata {
                created,
                accessed,
                is_readonly,
            })
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))?
    }

    async fn calculate_folder_size(&self, path: &str) -> AppResult<FolderSizeResult> {
        let clean_path = path.replace("local://", "");
        let path_obj = PathBuf::from(clean_path);
        let op_id = format!("folder_size:{}", path);
        let cancel_flag = crate::core::cancellation::register_operation(&op_id);
        let op_id_cleanup = op_id.clone();

        // Use rayon's pool to avoid blocking tokio completely, and jwalk for parallel listing
        let result = task::spawn_blocking(move || -> AppResult<FolderSizeResult> {
            if !path_obj.exists() || !path_obj.is_dir() {
                return Err(AppError::Vfs("Path is not a valid directory".to_string()));
            }

            use jwalk::WalkDir;
            use std::sync::atomic::{AtomicU64, Ordering};

            let total_bytes = AtomicU64::new(0);
            let file_count = AtomicU64::new(0);
            let folder_count = AtomicU64::new(0);

            WalkDir::new(&path_obj)
                .parallelism(jwalk::Parallelism::RayonDefaultPool {
                    busy_timeout: std::time::Duration::from_millis(10),
                })
                .into_iter()
                .par_bridge()
                .try_for_each(|entry_res| {
                    if crate::core::cancellation::is_cancelled(&cancel_flag) {
                        return Err(AppError::Cancelled);
                    }
                    if let Ok(entry) = entry_res {
                        if let Ok(metadata) = entry.metadata() {
                            if metadata.is_dir() {
                                folder_count.fetch_add(1, Ordering::Relaxed);
                            } else {
                                file_count.fetch_add(1, Ordering::Relaxed);
                                total_bytes.fetch_add(metadata.len(), Ordering::Relaxed);
                            }
                        }
                    }
                    Ok(())
                })?;

            Ok(FolderSizeResult {
                total_bytes: total_bytes.load(Ordering::Relaxed),
                file_count: file_count.load(Ordering::Relaxed),
                folder_count: folder_count.load(Ordering::Relaxed),
            })
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))?;

        crate::core::cancellation::unregister_operation(&op_id_cleanup);
        result
    }

    async fn calculate_file_hash(&self, path: &str, algo: &str) -> AppResult<String> {
        let clean_path = path.replace("local://", "");
        let path_buf = PathBuf::from(clean_path);
        let algo = algo.to_string();
        let op_id = format!("file_hash:{}", path);
        let cancel_flag = crate::core::cancellation::register_operation(&op_id);
        let op_id_cleanup = op_id.clone();

        let result = task::spawn_blocking(move || -> AppResult<String> {
            use crate::core::cancellation::is_cancelled;
            use sha2::{Digest, Sha256};
            use std::io::Read;

            if !path_buf.is_file() {
                return Err(AppError::Vfs("Not a valid file".to_string()));
            }

            let mut file = std::fs::File::open(&path_buf).map_err(AppError::Io)?;
            let hash_hex = match algo.to_lowercase().as_str() {
                "md5" => {
                    let mut context = md5::Context::new();
                    let mut buffer = [0; 8192];
                    loop {
                        if is_cancelled(&cancel_flag) {
                            return Err(AppError::Cancelled);
                        }
                        let count = file.read(&mut buffer).map_err(AppError::Io)?;
                        if count == 0 {
                            break;
                        }
                        context.consume(&buffer[..count]);
                    }
                    format!("{:x}", context.compute())
                }
                "sha256" => {
                    let mut hasher = Sha256::new();
                    let mut buffer = [0; 8192];
                    loop {
                        if is_cancelled(&cancel_flag) {
                            return Err(AppError::Cancelled);
                        }
                        let count = file.read(&mut buffer).map_err(AppError::Io)?;
                        if count == 0 {
                            break;
                        }
                        hasher.update(&buffer[..count]);
                    }
                    format!("{:x}", hasher.finalize())
                }
                _ => return Err(AppError::Vfs(format!("Unsupported algorithm: {}", algo))),
            };
            Ok(hash_hex)
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))?;

        crate::core::cancellation::unregister_operation(&op_id_cleanup);
        result
    }

    async fn get_entry(&self, path: &str) -> AppResult<DirectoryEntry> {
        let clean_path = path.replace("local://", "");
        let path_obj = clean_path.to_string();
        task::spawn_blocking(move || -> AppResult<DirectoryEntry> {
            let p = PathBuf::from(&path_obj);
            DirectoryEntry::from_path(&p).map_err(|e| AppError::Vfs(e.to_string()))
        })
        .await
        .map_err(|e| AppError::Other(e.to_string()))?
    }

    async fn download_file(&self, path: &str) -> AppResult<Vec<u8>> {
        let clean_path = path.replace("local://", "");
        tokio::fs::read(&clean_path).await.map_err(AppError::Io)
    }

    async fn upload_file(&self, path: &str, content: Vec<u8>) -> AppResult<()> {
        let clean_path = path.replace("local://", "");
        tokio::fs::write(&clean_path, content)
            .await
            .map_err(AppError::Io)
    }
}

// calculate_size_recursive was removed in favor of parallel jwalk implementation in calculate_folder_size
