use tauri::{command, AppHandle, Manager, State};
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use crate::error::{AppError, AppResult};
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use crate::core::utils::security::validate_path;
use crate::core::vfs::VfsRouter;

#[command]
pub async fn fs_read_preview(
    path: String, 
    max_size: u64,
    vfs: State<'_, VfsRouter>
) -> Result<String, String> {
    validate_path(&path).map_err(|e| e.to_string())?;
    let capped = (max_size as usize).min(10 * 1024 * 1024);
    if path.contains("://") && !path.starts_with("local://") {
        let buffer = vfs
            .download_file_head(&path, capped)
            .await
            .map_err(|e| e.to_string())?;
        let size_to_read = std::cmp::min(buffer.len(), capped);
        let content = String::from_utf8_lossy(&buffer[..size_to_read]).into_owned();
        return Ok(content);
    }

    let clean_path = path.strip_prefix("local://").unwrap_or(&path);
    let p = Path::new(clean_path);
    if !p.is_file() {
        return Err("Not a file or does not exist".into());
    }

    let mut file = File::open(p).map_err(|e| e.to_string())?;
    let metadata = file.metadata().map_err(|e| e.to_string())?;
    
    let size_to_read = std::cmp::min(metadata.len(), max_size) as usize;
    let mut buffer = vec![0; size_to_read];
    
    file.read_exact(&mut buffer).map_err(|e| e.to_string())?;
    
    let content = String::from_utf8_lossy(&buffer).into_owned();
    Ok(content)
}

const NATIVE_IMAGE_EXTS: &[&str] = &[
    "jpg", "jpeg", "png", "webp", "gif", "svg", "bmp", "ico", "avif",
];

#[command]
pub async fn fs_get_image_preview(
    app_handle: AppHandle,
    path: String,
    vfs: State<'_, VfsRouter>,
) -> AppResult<String> {
    validate_path(&path)?;
    let is_remote = path.contains("://") && !path.starts_with("local://");
    let ext = Path::new(&path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_lowercase();

    if !NATIVE_IMAGE_EXTS.contains(&ext.as_str()) {
        return Err(AppError::Other("Unsupported image format for preview".into()));
    }

    // Native formats that the browser/WebView can handle directly (if local)
    if !is_remote {
        let clean_path = path.strip_prefix("local://").unwrap_or(&path);
        let p = Path::new(clean_path);
        if !p.is_file() {
            return Err(AppError::Other("Not a file".into()));
        }
        #[cfg(desktop)]
        {
            let _ = app_handle.asset_protocol_scope().allow_file(p);
            if let Ok(canon) = fs::canonicalize(p) {
                let _ = app_handle.asset_protocol_scope().allow_file(&canon);
            }
        }
        return Ok(clean_path.to_string());
    }

    // Remote files need a temporary cached preview file
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|e| AppError::Other(e.to_string()))?;
    let preview_cache = app_data_dir.join("previews");

    if !preview_cache.exists() {
        fs::create_dir_all(&preview_cache).map_err(|e| AppError::Other(e.to_string()))?;
    }

    let mut hasher = DefaultHasher::new();
    path.hash(&mut hasher);
    "v5".hash(&mut hasher);

    let preview_filename = format!("{:x}.{}", hasher.finish(), ext);
    let preview_path = preview_cache.join(preview_filename);

    if preview_path.exists() {
        #[cfg(desktop)]
        let _ = app_handle.asset_protocol_scope().allow_file(&preview_path);
        return Ok(preview_path.to_string_lossy().to_string());
    }

    let buffer = vfs.download_file(&path).await?;
    fs::write(&preview_path, buffer).map_err(|e| AppError::Other(e.to_string()))?;

    #[cfg(desktop)]
    let _ = app_handle.asset_protocol_scope().allow_file(&preview_path);

    Ok(preview_path.to_string_lossy().to_string())
}
