use crate::core::vfs::VfsRouter;
use crate::error::{AppError, AppResult};
use image::imageops::FilterType;
use image::DynamicImage;
use std::collections::hash_map::DefaultHasher;
use std::fs;
use std::hash::{Hash, Hasher};
use tauri::{command, AppHandle, Manager, State};

#[command]
pub async fn get_thumbnail(
    app_handle: AppHandle,
    vfs: State<'_, VfsRouter>,
    path: String,
    size: u32,
) -> AppResult<String> {
    let is_remote = path.contains("://") && !path.starts_with("local://");

    // Extension check - robust split
    let ext = path.split('.').next_back().unwrap_or("").to_lowercase();
    let supported = [
        "jpg", "jpeg", "png", "bmp", "gif", "webp", "ico", "tiff", "tga", "dds", "svg",
    ];
    if !supported.contains(&ext.as_str()) {
        return Err(AppError::Other("Unsupported file type".into()));
    }

    // Cache directory
    let app_data_dir = app_handle
        .path()
        .app_data_dir()
        .map_err(|_| AppError::Other("Cannot resolve app data directory".into()))?;

    let cache_dir = app_data_dir.join("thumbnails");
    if !cache_dir.exists() {
        fs::create_dir_all(&cache_dir).map_err(|e| AppError::Other(e.to_string()))?;
    }

    // Generate hash for filename
    let mut hasher = DefaultHasher::new();
    path.hash(&mut hasher);
    size.hash(&mut hasher);

    // For local files we add mod_time to hash for invalidation
    if !is_remote {
        let clean_local = path.replace("local://", "");
        if let Ok(metadata) = fs::metadata(&clean_local) {
            if let Ok(mtime) = metadata.modified() {
                if let Ok(duration) = mtime.duration_since(std::time::UNIX_EPOCH) {
                    duration.as_secs().hash(&mut hasher);
                }
            }
        }
    }

    let hash = hasher.finish();
    let thumb_file_name = format!("thumb_{:x}.png", hash);
    let thumb_path = cache_dir.join(thumb_file_name);

    // Quick path: return if cached
    if thumb_path.exists() {
        return Ok(thumb_path.to_string_lossy().replace("\\", "/"));
    }

    // SVG special case (local only for now, or simple passthrough)
    if ext == "svg" && !is_remote {
        let clean_local = path.replace("local://", "");
        if let Ok(abs_path) = fs::canonicalize(&clean_local) {
            #[cfg(desktop)]
            let _ = app_handle.asset_protocol_scope().allow_file(&abs_path);
            return Ok(abs_path.to_string_lossy().replace("\\", "/"));
        }
    }

    // Slow path: Generate thumbnail
    let data = if is_remote {
        println!(
            "Thumbnails: Downloading remote file for thumbnail: {}",
            path
        );
        vfs.download_file(&path).await?
    } else {
        let clean_local = path.replace("local://", "");
        fs::read(&clean_local)
            .map_err(|e| AppError::Other(format!("Thumbnail read error: {}", e)))?
    };

    let thumb_path_clone = thumb_path.clone();
    tokio::task::spawn_blocking(move || -> AppResult<()> {
        let img = image::load_from_memory(&data)
            .map_err(|e| AppError::Other(format!("Image load error: {}", e)))?;
        let thumbnail: DynamicImage = img.resize(size, size, FilterType::Triangle);
        thumbnail
            .save(&thumb_path_clone)
            .map_err(|e| AppError::Other(format!("Thumbnail save error: {}", e)))?;
        Ok(())
    })
    .await
    .map_err(|e| AppError::Other(e.to_string()))??;

    Ok(thumb_path.to_string_lossy().replace("\\", "/"))
}
