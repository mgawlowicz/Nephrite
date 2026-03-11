use crate::core::sys::security::check_folder_security;
use crate::core::vfs::VfsRouter;
use crate::error::{AppError, AppResult};
use lazy_static::lazy_static;
use std::fs;
use std::path::Path;
use std::sync::Mutex;
use tauri::command;
use tauri::State;

#[derive(Clone)]
pub struct Clipboard {
    paths: Vec<String>,
    mode: String, // "copy" or "cut"
}

lazy_static! {
    static ref CLIPBOARD: Mutex<Option<Clipboard>> = Mutex::new(None);
}

#[command]
pub fn set_clipboard(paths: Vec<String>, mode: String) -> AppResult<()> {
    if mode != "copy" && mode != "cut" {
        return Err(AppError::Other("Invalid mode".into()));
    }
    let mut clipboard = CLIPBOARD
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    *clipboard = Some(Clipboard { paths, mode });
    Ok(())
}

/// Check if a path is a remote VFS path (e.g. ftp://)
fn is_remote(path: &str) -> bool {
    path.contains("://") && !path.starts_with("local://")
}

/// Extract the file name from any path (local or remote)
fn extract_filename(path: &str) -> String {
    if is_remote(path) {
        // For remote paths like "ftp://conn_id/dir/file.txt"
        path.rsplit('/').next().unwrap_or("file").to_string()
    } else {
        Path::new(path)
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| "file".to_string())
    }
}

#[command]
pub async fn paste_clipboard(dest: String, vfs: State<'_, VfsRouter>) -> AppResult<Vec<String>> {
    let cb = {
        let clipboard_guard = CLIPBOARD
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner());
        clipboard_guard
            .clone()
            .ok_or(AppError::Other("Clipboard is empty".into()))?
    };

    let dest_is_remote = is_remote(&dest);
    let any_src_remote = cb.paths.iter().any(|p| is_remote(p));

    // If both source and destination are local, use the original fast local-only path
    if !dest_is_remote && !any_src_remote {
        return paste_local_only(cb, dest).await;
    }

    // Cross-provider paste: use VFS download/upload
    let mut results = Vec::new();

    for src in &cb.paths {
        let src_is_remote = is_remote(src);
        let filename = extract_filename(src);

        let target = if dest_is_remote {
            if dest.ends_with('/') {
                format!("{}{}", dest, filename)
            } else {
                format!("{}/{}", dest, filename)
            }
        } else {
            let dest_path = Path::new(&dest).join(&filename);
            dest_path.to_string_lossy().to_string()
        };

        // Download content from source
        let content = if src_is_remote {
            match vfs.download_file(src).await {
                Ok(data) => data,
                Err(e) => {
                    results.push(format!("{}: download failed - {}", filename, e));
                    continue;
                }
            }
        } else {
            // Local source → read file
            match fs::read(src) {
                Ok(data) => data,
                Err(e) => {
                    results.push(format!("{}: read failed - {}", filename, e));
                    continue;
                }
            }
        };

        // Upload content to destination
        let upload_result = if dest_is_remote {
            vfs.upload_file(&target, content).await
        } else {
            // Write to local filesystem
            fs::write(&target, &content).map_err(|e| AppError::Other(e.to_string()))
        };

        match upload_result {
            Ok(_) => {
                // If cut mode, delete the source
                if cb.mode == "cut" {
                    if src_is_remote {
                        let _ = vfs.delete(src).await;
                    } else {
                        let _ = trash::delete(src);
                    }
                }
                results.push(format!(
                    "{}: {}",
                    filename,
                    if cb.mode == "copy" { "copied" } else { "moved" }
                ));
            }
            Err(e) => {
                results.push(format!("{}: upload failed - {}", filename, e));
            }
        }
    }

    Ok(results)
}

/// Original local-only paste logic (fast path for local → local transfers)
async fn paste_local_only(cb: Clipboard, dest: String) -> AppResult<Vec<String>> {
    tokio::task::spawn_blocking(move || -> AppResult<Vec<String>> {
        let dest_path = fs::canonicalize(&dest)
            .map_err(|_| AppError::Other("Invalid destination path".into()))?;
        if !dest_path.exists() || !dest_path.is_dir() {
            return Err(AppError::Other("Destination folder does not exist.".into()));
        }

        let same_dir = cb.paths.iter().all(|src| {
            if let Ok(src_path) = fs::canonicalize(src) {
                src_path.parent() == Some(&dest_path)
            } else {
                false
            }
        });

        if same_dir {
            return Err(AppError::Other(
                "Nie można wkleić plików w tym samym katalogu.".into(),
            ));
        }

        let mut results = Vec::new();

        for src in cb.paths {
            let src_path = match fs::canonicalize(&src) {
                Ok(p) => p,
                Err(_) => {
                    results.push(format!("{}: not found", src));
                    continue;
                }
            };

            if let Ok(metadata) = fs::symlink_metadata(&src_path) {
                let (_, is_restricted) = check_folder_security(&src, &metadata);
                if is_restricted {
                    results.push(format!("{}: restricted", src));
                    continue;
                }
            }

            if !src_path.exists() {
                results.push(format!("{}: not found", src));
                continue;
            }

            let metadata = match fs::symlink_metadata(&src_path) {
                Ok(m) => m,
                Err(e) => {
                    results.push(format!("{}: {}", src, e));
                    continue;
                }
            };

            if metadata.file_type().is_symlink() {
                results.push(format!("{}: symlink not allowed", src));
                continue;
            }

            let file_name = src_path.file_name().ok_or(AppError::Other("Invalid source path".into()))?;
            let mut target = dest_path.join(file_name);

            // Obsługa konfliktów nazw
            if target.exists() {
                let stem = src_path.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_default();
                let ext = src_path.extension().map(|e| e.to_string_lossy().to_string()).unwrap_or_default();
                target = crate::core::utils::naming::generate_unique_path(&dest_path, &stem, &ext);
            }

            // Wykonanie operacji
            let op_result = if cb.mode == "copy" {
                if src_path.is_dir() {
                    copy_dir_all(&src_path, &target, 0)?;
                } else {
                    fs::copy(&src_path, &target).map_err(|e| e.to_string())?;
                }
                format!("{}: copied", src)
            } else {
                // CUT (move)
                let src_prefix = src_path.components().next().unwrap();
                let dest_prefix = dest_path.components().next().unwrap();

                if src_prefix == dest_prefix {
                    // Ten sam dysk → rename
                    fs::rename(&src_path, &target).map_err(|e| e.to_string())?;
                } else {
                    // Inny dysk → kopiowanie + przeniesienie do kosza
                    if src_path.is_dir() {
                        copy_dir_all(&src_path, &target, 0)?;
                        trash::delete(&src_path).map_err(|e| e.to_string())?;
                    } else {
                        fs::copy(&src_path, &target).map_err(|e| e.to_string())?;
                        trash::delete(&src_path).map_err(|e| e.to_string())?;
                    }
                }
                format!("{}: moved", src)
            };

            results.push(op_result);
        }

        Ok(results)
    })
    .await
    .map_err(|e| AppError::Other(e.to_string()))?
}

// Funkcja do kopiowania folderów rekurencyjnie z limitem głębokości
pub fn copy_dir_all(src: &Path, dst: &Path, depth: usize) -> Result<(), String> {
    if depth > 50 {
        return Err("Directory depth limit exceeded".into());
    }
    fs::create_dir_all(dst).map_err(|e| e.to_string())?;
    for entry in fs::read_dir(src).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path();
        let target = dst.join(entry.file_name());
        let metadata = fs::symlink_metadata(&path).map_err(|e| e.to_string())?;
        if metadata.file_type().is_symlink() {
            continue; // pomijamy symlinki
        }
        if path.is_dir() {
            copy_dir_all(&path, &target, depth + 1)?;
        } else {
            fs::copy(&path, &target).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}
