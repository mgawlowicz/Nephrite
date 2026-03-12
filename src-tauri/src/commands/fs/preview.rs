use tauri::{command, AppHandle, Manager};
use std::fs::{self, File};
use std::io::Read;
use std::path::Path;
use crate::error::{AppError, AppResult};
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};

#[command]
pub fn fs_read_preview(path: String, max_size: u64) -> Result<String, String> {
    let p = Path::new(&path);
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

#[command]
pub async fn fs_get_image_preview(
    app_handle: AppHandle,
    path: String,
) -> AppResult<String> {
    let p = Path::new(&path);
    if !p.is_file() {
        return Err(AppError::Other("Not a file".into()));
    }

    let ext = p.extension().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();

    // Native formats that the browser/WebView2 can handle directly
    if ["jpg", "jpeg", "png", "webp", "gif", "svg", "bmp", "ico", "avif"].contains(&ext.as_str()) {
        return Ok(path);
    }

    // Specialized formats (HEIC, RAW) need conversion to a temporary preview file
    let app_data_dir = app_handle.path().app_data_dir().map_err(|e| AppError::Other(e.to_string()))?;
    let preview_cache = app_data_dir.join("previews");
    
    if !preview_cache.exists() {
        fs::create_dir_all(&preview_cache).map_err(|e| AppError::Other(e.to_string()))?;
    }

    // Create a stable hash for the preview filename
    let mut hasher = DefaultHasher::new();
    path.hash(&mut hasher);
    // Include mod time to invalidate cache if file changes
    if let Ok(metadata) = fs::metadata(&path) {
        if let Ok(mtime) = metadata.modified() {
            mtime.hash(&mut hasher);
        }
    }
    "v4".hash(&mut hasher);
    
    let preview_filename = format!("{:x}.jpg", hasher.finish());
    let preview_path = preview_cache.join(preview_filename);

    if preview_path.exists() {
        return Ok(preview_path.to_string_lossy().to_string());
    }

    // Perform conversion in a blocking thread to avoid locking the async executor
    let path_clone = path.clone();
    let preview_path_clone = preview_path.clone();
    
    tokio::task::spawn_blocking(move || {
        let ext = Path::new(&path_clone).extension().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();
        
        if ["raw", "dng", "nef"].contains(&ext.as_str()) {
            // Plan A: Use tiff crate to find a JPEG-compressed IFD (very common in DNG/NEF)
            let file = File::open(&path_clone).map_err(|e| AppError::Other(e.to_string()))?;
            let mut decoder = tiff::decoder::Decoder::new(file).map_err(|e| AppError::Other(e.to_string()))?;
            
            loop {
                let (width, height) = decoder.dimensions().map_err(|e| AppError::Other(e.to_string()))?;
                // We are looking for a reasonable size thumbnail (not the tiny 160x120 one if possible, and not the huge raw data)
                // But any JPEG-compressed IFD is a good candidate for a preview.
                
                // We can't easily check compression type without decoding in this crate's current API,
                // but usually the first IFD in a DNG is the thumbnail.
                
                // If the first IFD is small, it's likely the thumbnail.
                if width < 5000 && height < 5000 {
                   // Try to get the raw offsets if it's JPEG
                   // Actually, let's try Plan B immediately if tiff decoding fails or is too complex.
                   break; 
                }

                if decoder.more_images() {
                    decoder.next_image().ok();
                } else {
                    break;
                }
            }

            // Plan B: Heuristic Scan for JPEG SOI (0xFF 0xD8 0xFF)
            // This is extremely effective for RAW files which almost always embed a standard JPEG.
            let mut file = File::open(&path_clone).map_err(|e| AppError::Other(e.to_string()))?;
            let mut head = vec![0u8; 4 * 1024 * 1024]; // Scan first 4MB
            let n = file.read(&mut head).map_err(|e| AppError::Other(e.to_string()))?;
            
            for i in 0..(n - 4) {
                // SOI marker: FF D8 FF
                if head[i] == 0xFF && head[i+1] == 0xD8 && head[i+2] == 0xFF {
                    let mut file = File::open(&path_clone).map_err(|e| AppError::Other(e.to_string()))?;
                    use std::io::Seek;
                    file.seek(std::io::SeekFrom::Start(i as u64)).map_err(|e| AppError::Other(e.to_string()))?;
                    
                    let mut jpeg_data = Vec::new();
                    file.read_to_end(&mut jpeg_data).map_err(|e| AppError::Other(e.to_string()))?;
                    
                    // --- Orientation Correction ---
                    let mut orientation = 1;
                    if let Ok(file_exif) = File::open(&path_clone) {
                        let mut bufreader = std::io::BufReader::new(file_exif);
                        let exifreader = exif::Reader::new();
                        if let Ok(exif) = exifreader.read_from_container(&mut bufreader) {
                            // Professional RAW files often store orientation in different IFDs
                            // Search all fields for the Orientation tag
                            for field in exif.fields() {
                                if field.tag == exif::Tag::Orientation {
                                    if let Some(v) = field.value.get_uint(0) {
                                        orientation = v;
                                        // Priority: usually IFD0 (PRIMARY) is what we want, 
                                        // so we don't break immediately if we find others, 
                                        // but PRIMARY should win.
                                        if field.ifd_num == exif::In::PRIMARY { break; }
                                    }
                                }
                            }
                        }
                    }

                    // 2. Load the JPEG and apply rotation. 
                    // Note: We use image::load_from_memory which gives us raw pixels.
                    if let Ok(mut img) = image::load_from_memory(&jpeg_data) {
                        if orientation > 1 {
                            match orientation {
                                2 => img = img.flipv(),
                                3 => img = img.rotate180(),
                                4 => img = img.fliph(),
                                5 => { img = img.rotate90(); img = img.flipv(); },
                                6 => img = img.rotate90(),
                                7 => { img = img.rotate270(); img = img.flipv(); },
                                8 => img = img.rotate270(),
                                _ => {}
                            }
                        }
                        // Save the final image (physically rotated)
                        img.save(&preview_path_clone).map_err(|e| AppError::Other(e.to_string()))?;
                        return Ok(());
                    }

                    // Fallback: save original if rotation fails
                    fs::write(&preview_path_clone, jpeg_data).map_err(|e| AppError::Other(e.to_string()))?;
                    return Ok(());
                }
            }

            return Err(AppError::Other("Could not find any embedded preview in RAW file".into()));
        }

        // Note: HEIC/HEIF is not supported for backend conversion because libheif requires native C dependencies and vcpkg.
        // On Windows, users should install "HEIF Image Extensions" from the Microsoft Store to let the browser handle it.
        Err(AppError::Other("Unsupported format for conversion (HEIC requires system extensions)".into()))
    }).await.map_err(|e| AppError::Other(e.to_string()))??;

    Ok(preview_path.to_string_lossy().to_string())
}
