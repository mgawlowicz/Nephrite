use tauri::{command, AppHandle, Manager, State};
use std::fs::{self, File};
use std::io::Read;
use std::path::{Path, PathBuf};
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
    if path.contains("://") && !path.starts_with("local://") {
        let buffer = vfs.download_file(&path).await.map_err(|e| e.to_string())?;
        let size_to_read = std::cmp::min(buffer.len(), max_size as usize);
        let content = String::from_utf8_lossy(&buffer[..size_to_read]).into_owned();
        return Ok(content);
    }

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
    vfs: State<'_, VfsRouter>,
) -> AppResult<String> {
    validate_path(&path)?;
    let is_remote = path.contains("://") && !path.starts_with("local://");
    
    let p = if !is_remote {
        PathBuf::from(&path)
    } else {
        // We'll determine the local path after downloading
        PathBuf::new()
    };

    if !is_remote && !p.is_file() {
        return Err(AppError::Other("Not a file".into()));
    }

    let ext = Path::new(&path).extension().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();

    // Native formats that the browser/WebView2 can handle directly (if local)
    if !is_remote && ["jpg", "jpeg", "png", "webp", "gif", "svg", "bmp", "ico", "avif"].contains(&ext.as_str()) {
        return Ok(path);
    }

    // Specialized formats or remote files need a temporary preview file
    let app_data_dir = app_handle.path().app_data_dir().map_err(|e| AppError::Other(e.to_string()))?;
    let preview_cache = app_data_dir.join("previews");
    
    if !preview_cache.exists() {
        fs::create_dir_all(&preview_cache).map_err(|e| AppError::Other(e.to_string()))?;
    }

    // Create a stable hash for the preview filename
    let mut hasher = DefaultHasher::new();
    path.hash(&mut hasher);
    
    if !is_remote {
        // Include mod time for local files to invalidate cache
        if let Ok(metadata) = fs::metadata(&p) {
            if let Ok(mtime) = metadata.modified() {
                mtime.hash(&mut hasher);
            }
        }
    }
    "v5".hash(&mut hasher);
    
    let preview_filename = format!("{:x}.jpg", hasher.finish());
    let preview_path = preview_cache.join(preview_filename);

    if preview_path.exists() {
        return Ok(preview_path.to_string_lossy().to_string());
    }

    // If remote, we must download it first to a temporary location
    let source_path = if is_remote {
        let download_path = preview_cache.join(format!("{:x}.{}", hasher.finish(), ext));
        let buffer = vfs.download_file(&path).await?;
        fs::write(&download_path, buffer).map_err(|e| AppError::Other(e.to_string()))?;
        download_path
    } else {
        p
    };

    // Now we have a local file at source_path.
    // If it's a native format AND it was remote, we can just use the downloaded file (maybe rename to .jpg or just return it).
    // Actually, it's safer to always convert if it's not native, or just move if it is.
    
    if ["jpg", "jpeg", "png", "webp", "gif", "svg", "bmp", "ico", "avif"].contains(&ext.as_str()) {
        if is_remote {
             // Rename download_path to preview_path for consistency
             fs::rename(&source_path, &preview_path).ok();
             return Ok(preview_path.to_string_lossy().to_string());
        }
        return Ok(path);
    }

    // Perform conversion in a blocking thread
    let sp_clone = source_path.clone();
    let pp_clone = preview_path.clone();
    
    tokio::task::spawn_blocking(move || {
        process_image_to_jpeg(&sp_clone, &pp_clone)
    }).await.map_err(|e| AppError::Other(e.to_string()))??;

    // Clean up temporary download if it wasn't the final preview path
    if is_remote && source_path != preview_path {
        let _ = fs::remove_file(source_path);
    }

    Ok(preview_path.to_string_lossy().to_string())
}

fn process_image_to_jpeg(source_path: &Path, preview_path: &Path) -> AppResult<()> {
    let ext = source_path.extension().and_then(|s| s.to_str()).unwrap_or("").to_lowercase();
    
    if ["raw", "dng", "nef"].contains(&ext.as_str()) {
        // Plan A: Use tiff crate to find a JPEG-compressed IFD
        if let Ok(file) = File::open(&source_path) {
            if let Ok(mut decoder) = tiff::decoder::Decoder::new(file) {
                loop {
                    if let Ok((width, height)) = decoder.dimensions() {
                        if width < 5000 && height < 5000 {
                           break; 
                        }
                    }
                    if decoder.more_images() {
                        decoder.next_image().ok();
                    } else {
                        break;
                    }
                }
            }
        }

        // Plan B: Heuristic Scan for JPEG SOI
        let mut file = File::open(&source_path).map_err(|e| AppError::Other(e.to_string()))?;
        let mut head = vec![0u8; 4 * 1024 * 1024]; // Scan first 4MB
        let n = file.read(&mut head).map_err(|e| AppError::Other(e.to_string()))?;
        
        for i in 0..(n - 4) {
            if head[i] == 0xFF && head[i+1] == 0xD8 && head[i+2] == 0xFF {
                let mut file = File::open(&source_path).map_err(|e| AppError::Other(e.to_string()))?;
                use std::io::Seek;
                file.seek(std::io::SeekFrom::Start(i as u64)).map_err(|e| AppError::Other(e.to_string()))?;
                
                let mut jpeg_data = Vec::new();
                file.read_to_end(&mut jpeg_data).map_err(|e| AppError::Other(e.to_string()))?;
                
                // Orientation Correction
                let mut orientation = 1;
                if let Ok(file_exif) = File::open(&source_path) {
                    let mut bufreader = std::io::BufReader::new(file_exif);
                    let exifreader = exif::Reader::new();
                    if let Ok(exif) = exifreader.read_from_container(&mut bufreader) {
                        for field in exif.fields() {
                            if field.tag == exif::Tag::Orientation {
                                if let Some(v) = field.value.get_uint(0) {
                                    orientation = v;
                                    if field.ifd_num == exif::In::PRIMARY { break; }
                                }
                            }
                        }
                    }
                }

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
                    img.save(&preview_path).map_err(|e| AppError::Other(e.to_string()))?;
                    return Ok(());
                }

                fs::write(&preview_path, jpeg_data).map_err(|e| AppError::Other(e.to_string()))?;
                return Ok(());
            }
        }
        return Err(AppError::Other("Could not find any embedded preview in RAW file".into()));
    }

    Err(AppError::Other("Unsupported format for conversion".into()))
}
