use crate::core::vfs::VfsRouter;
use crate::error::{AppError, AppResult};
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
    let is_remote_clone = is_remote;
    let path_clone = path.clone();

    // If remote, await the download natively in async
    let remote_data = if is_remote_clone {
        println!(
            "Thumbnails: Downloading remote file for thumbnail: {}",
            path_clone
        );
        Some(vfs.download_file(&path_clone).await?)
    } else {
        None
    };

    let thumb_path_clone = thumb_path.clone();
    tokio::task::spawn_blocking(move || -> AppResult<()> {
        let img = if is_remote_clone {
            // decode from memory for remote files
            image::load_from_memory(remote_data.as_ref().unwrap())
                .map_err(|e| AppError::Other(format!("Image load error: {}", e)))?
        } else {
            // directly open and parse file streaming (saves memory over fs::read)
            let clean_local = path_clone.replace("local://", "");
            image::ImageReader::open(&clean_local)
                .map_err(|e| AppError::Other(format!("Cannot open local file: {}", e)))?
                .with_guessed_format()
                .map_err(|e| AppError::Other(format!("Cannot guess format: {}", e)))?
                .decode()
                .map_err(|e| AppError::Other(format!("Image decode error: {}", e)))?
        };

        // Aspect ratio calculation matching `thumbnail()`
        let (width, height) = (img.width(), img.height());
        let mut target_w = width;
        let mut target_h = height;

        if width > size || height > size {
            let xr = size as f32 / width as f32;
            let yr = size as f32 / height as f32;
            let ratio = xr.min(yr);
            target_w = (width as f32 * ratio).round() as u32;
            target_h = (height as f32 * ratio).round() as u32;
        }
        
        target_w = target_w.max(1);
        target_h = target_h.max(1);

        // Convert to RGBA8 for SIMD processing
        let img_rgba8 = img.into_rgba8();
        let src_width = std::num::NonZeroU32::new(width).unwrap();
        let src_height = std::num::NonZeroU32::new(height).unwrap();
        
        let src_image = fast_image_resize::Image::from_vec_u8(
            src_width,
            src_height,
            img_rgba8.into_raw(),
            fast_image_resize::PixelType::U8x4,
        ).map_err(|e| AppError::Other(format!("SIMD src initialization error: {:?}", e)))?;

        let dst_width = std::num::NonZeroU32::new(target_w).unwrap();
        let dst_height = std::num::NonZeroU32::new(target_h).unwrap();
        
        let mut dst_image = fast_image_resize::Image::new(
            dst_width,
            dst_height,
            src_image.pixel_type()
        );

        // Fast bilinear convolution resize using SIMD
        let mut resizer = fast_image_resize::Resizer::new(
            fast_image_resize::ResizeAlg::Convolution(fast_image_resize::FilterType::Bilinear)
        );
        resizer.resize(&src_image.view(), &mut dst_image.view_mut())
            .map_err(|e| AppError::Other(format!("SIMD resize error: {:?}", e)))?;

        let result_buf = image::RgbaImage::from_raw(target_w, target_h, dst_image.into_vec())
            .ok_or_else(|| AppError::Other("Failed to construct final RgbaImage".into()))?;
        
        let final_dyn = image::DynamicImage::ImageRgba8(result_buf);
        final_dyn
            .save(&thumb_path_clone)
            .map_err(|e| AppError::Other(format!("Thumbnail save error: {}", e)))?;
            
        Ok(())
    })
    .await
    .map_err(|e| AppError::Other(e.to_string()))??;

    Ok(thumb_path.to_string_lossy().replace("\\", "/"))
}
