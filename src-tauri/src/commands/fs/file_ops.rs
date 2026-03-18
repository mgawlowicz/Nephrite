use crate::core::utils::security::validate_path;
use crate::core::vfs::VfsRouter;
use crate::error::{AppError, AppResult};
use crate::models::{ExtendedMetadata, FolderSizeResult};
use tauri::command;
use tauri::State;

#[command]
pub async fn create_folder(path: String, vfs: State<'_, VfsRouter>) -> AppResult<String> {
    validate_path(&path)?;
    vfs.create_folder(&path).await
}

#[command]
pub async fn create_file(path: String, vfs: State<'_, VfsRouter>) -> AppResult<String> {
    validate_path(&path)?;
    vfs.create_file(&path).await
}

#[command]
pub async fn rename_file(
    old_path: String,
    new_name: String,
    vfs: State<'_, VfsRouter>,
) -> AppResult<()> {
    validate_path(&old_path)?;
    vfs.rename(&old_path, &new_name).await
}

#[command]
pub async fn delete_file(path: String, vfs: State<'_, VfsRouter>) -> AppResult<()> {
    validate_path(&path)?;
    vfs.delete(&path).await
}

#[command]
pub async fn get_parent_path(path: String) -> AppResult<Option<String>> {
    // Handle URI-based paths (ftp://conn_id/remote/path)
    if let Some(pos) = path.find("://") {
        let scheme = &path[..pos]; // e.g. "ftp"
        let after_scheme = &path[pos + 3..]; // e.g. "conn_id/remote/path"

        // Split into connection ID and remote path
        let (conn_id, remote_path) = match after_scheme.find('/') {
            Some(idx) => (&after_scheme[..idx], &after_scheme[idx..]),
            None => return Ok(None), // Just "ftp://conn_id" — no parent
        };

        // Trim trailing slashes from remote path
        let trimmed = remote_path.trim_end_matches('/');

        // If remote path is empty or just "/", we're at root — no parent
        if trimmed.is_empty() || trimmed == "/" {
            return Ok(None);
        }

        // Find last "/" to get parent
        match trimmed.rfind('/') {
            Some(idx) => {
                let parent_remote = &trimmed[..idx];
                if parent_remote.is_empty() {
                    // Parent is root of the connection
                    Ok(Some(format!("{}://{}/", scheme, conn_id)))
                } else {
                    Ok(Some(format!("{}://{}{}", scheme, conn_id, parent_remote)))
                }
            }
            None => Ok(Some(format!("{}://{}/", scheme, conn_id))),
        }
    } else {
        // Local path — use std::path
        let p = std::path::Path::new(&path);
        match p.parent() {
            Some(parent) => Ok(Some(parent.to_string_lossy().to_string())),
            None => Ok(None),
        }
    }
}

#[command]
pub async fn get_extended_metadata(
    path: String,
    vfs: State<'_, VfsRouter>,
) -> AppResult<ExtendedMetadata> {
    validate_path(&path)?;
    vfs.get_metadata(&path).await
}

#[command]
pub async fn calculate_folder_size(
    path: String,
    vfs: State<'_, VfsRouter>,
) -> AppResult<FolderSizeResult> {
    validate_path(&path)?;
    let target_path = path.clone();
    crate::core::cancellation::cancel_matching_operations(move |id| {
        id.starts_with("folder_size:") && !id.ends_with(&target_path)
    });
    vfs.calculate_folder_size(&path).await
}

#[command]
pub async fn calculate_file_hash(
    path: String,
    algo: String,
    vfs: State<'_, VfsRouter>,
) -> AppResult<String> {
    validate_path(&path)?;
    let target_path = path.clone();
    crate::core::cancellation::cancel_matching_operations(move |id| {
        id.starts_with("file_hash:") && !id.ends_with(&target_path)
    });
    vfs.calculate_file_hash(&path, &algo).await
}

/// Cancel a long-running operation (e.g. file hash or folder size calculation).
/// The operation_id follows the pattern: "file_hash:{path}" or "folder_size:{path}"
#[command]
pub fn cancel_operation(operation_id: String) -> AppResult<bool> {
    Ok(crate::core::cancellation::cancel_operation(&operation_id))
}

#[command]
pub fn open_terminal(path: String) -> AppResult<()> {
    validate_path(&path)?;
    let mut cmd;
    #[cfg(target_os = "windows")]
    {
        cmd = std::process::Command::new("cmd");
        cmd.arg("/C").arg("start").arg("cmd");
    }
    #[cfg(not(target_os = "windows"))]
    {
        // Simple fallback for linux / mac
        #[cfg(target_os = "macos")]
        {
            cmd = std::process::Command::new("open");
            cmd.arg("-a").arg("Terminal").arg(&path);
        }
        #[cfg(target_os = "linux")]
        {
            cmd = std::process::Command::new("x-terminal-emulator");
            cmd.arg("--working-directory").arg(&path);
        }
    }

    #[cfg(target_os = "windows")]
    cmd.current_dir(&path);

    cmd.spawn().map_err(AppError::Io)?;
    Ok(())
}
