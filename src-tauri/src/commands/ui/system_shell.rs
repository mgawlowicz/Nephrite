use tauri::{command, State};
use crate::core::sys::security::check_folder_security;
use std::path::Path;
use crate::core::vfs::VfsRouter;
use std::env;
use std::fs;

#[command]
pub fn reveal_in_explorer(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Err("Path does not exist".into());
    }

    #[cfg(target_os = "windows")]
    {
        let formatted_path = path.replace("/", "\\");
        if target.is_dir() {
            std::process::Command::new("explorer")
                .arg(format!("{}", formatted_path))
                .spawn()
                .map_err(|e| e.to_string())?;
        } else {
            std::process::Command::new("explorer")
                .arg(format!("/select,{}", formatted_path))
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "linux")]
    {
        let folder = if target.is_file() {
            target.parent().unwrap_or_else(|| Path::new("/"))
        } else {
            target
        };

        std::process::Command::new("xdg-open")
            .arg(folder)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[command]
pub async fn open_file(path: String, vfs: State<'_, VfsRouter>) -> Result<(), String> {
    // Check if it's a remote path (contains :// and isn't local://)
    if path.contains("://") && !path.starts_with("local://") {
        println!("FTP/Remote: Starting download of {}", path);
        
        let data = match vfs.download_file(&path).await {
            Ok(d) => d,
            Err(e) => {
                println!("FTP/Remote: Download failed: {}", e);
                return Err(e);
            }
        };
        
        println!("FTP/Remote: Downloaded {} bytes.", data.len());
        
        // Save to temp folder
        let temp_dir = env::temp_dir();
        // Extract filename from the end of the URI
        let file_name = path.split('/').last().unwrap_or("temp_download");
            
        let temp_path = temp_dir.join(file_name);
        if let Err(e) = fs::write(&temp_path, data) {
            println!("FTP/Remote: Failed to write to temp file: {}", e);
            return Err(e.to_string());
        }
        
        println!("FTP/Remote: File saved to {:?}. Attempting to open...", temp_path);
        if let Err(e) = open::that(&temp_path) {
            println!("FTP/Remote: Shell 'open' command failed: {}", e);
            return Err(e.to_string());
        }
        
        return Ok(());
    }

    // Local path handling
    let clean_path = if path.starts_with("local://") {
        path.replace("local://", "")
    } else {
        path.clone()
    };

    let target = Path::new(&clean_path);
    if !target.exists() {
        return Err("File does not exist".into());
    }

    if let Ok(metadata) = std::fs::symlink_metadata(&clean_path) {
        let (_, is_restricted) = check_folder_security(&clean_path, &metadata);
        if is_restricted {
            return Err("Restricted paths cannot be opened.".into());
        }
    }

    open::that(&clean_path).map_err(|e| e.to_string())?;
    Ok(())
}

#[command]
pub fn open_with_dialog(path: String) -> Result<(), String> {
    if !Path::new(&path).exists() {
        return Err("File does not exist".into());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32.exe")
            .arg("shell32.dll,OpenAs_RunDLL")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}
