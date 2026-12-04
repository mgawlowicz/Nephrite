use crate::core::fs::fs_watcher::FsWatcherManager;
use crate::core::vfs::VfsRouter;
use crate::error::{AppError, AppResult};
use crate::models::DirectoryEntry;
use tauri::Manager;
use tauri::State;

use crate::core::collections::watcher::CollectionWatcherManager;
use crate::core::utils::security::validate_path;

/// Globalny stan aplikacji – manager watcherów
pub struct AppState {
    pub watcher_manager: FsWatcherManager,
    pub collection_watcher: CollectionWatcherManager,
    pub shared_disks: std::sync::Arc<tokio::sync::RwLock<sysinfo::Disks>>,
}

// use crate::core::fs::disk_manager::get_available_space; // removed in favor of shared disks state

#[derive(serde::Deserialize)]
pub struct OpenDirectoryOptions {
    pub sort_key: String,
    pub sort_dir: String,
    pub sort_grouped: bool,
}

#[tauri::command]
pub async fn open_directory(
    panel_id: String,
    path: String,
    options: OpenDirectoryOptions,
    app: tauri::AppHandle,
    vfs: State<'_, VfsRouter>,
    state: State<'_, AppState>,
) -> AppResult<()> {
    validate_path(&path)?;
    // Pobieranie wolnego miejsca na dysku i rozszerzenie uprawnień assetProtocol (tylko dla ścieżek lokalnych)
    let available_space = if !path.contains("://") || path.starts_with("local://") {
        let clean_path = path.replace("local://", "");
        let disks = state.shared_disks.read().await;
        if let Ok(abs_path) = std::fs::canonicalize(&clean_path) {
            if is_path_within_mounted_drives(&abs_path, &disks) {
                #[cfg(desktop)]
                {
                    let _ = app.asset_protocol_scope().allow_directory(&abs_path, false);
                    let _ = app.asset_protocol_scope().allow_directory(std::path::Path::new(&clean_path), false);
                }
            }
        }
        crate::core::fs::disk_manager::get_available_space_from_disks(&disks, &clean_path)
    } else {
        None
    };

    let current_seq = state.watcher_manager.get_next_sequence(&panel_id).await;

    let mut rx = vfs
        .list_dir(&path, &options.sort_key, &options.sort_dir, options.sort_grouped)
        .await?;
    let mut is_first = true;

    while let Some(chunk_res) = rx.recv().await {
        if !state.watcher_manager.is_sequence_current(&panel_id, current_seq).await {
            break;
        }

        let chunk = chunk_res?;
        let payload = crate::models::DirectoryChunkPayload {
            panel_id: panel_id.clone(),
            path: path.clone(),
            chunk,
            available_space: if is_first { available_space } else { None },
            sequence_id: current_seq,
            is_first,
            is_last: false,
            error: None,
        };
        crate::events::emit_directory_chunk(&app, payload);
        is_first = false;
    }

    // Ostatni pakiet (kończący streamowanie)
    if state.watcher_manager.is_sequence_current(&panel_id, current_seq).await {
        let final_payload = crate::models::DirectoryChunkPayload {
            panel_id,
            path,
            chunk: vec![],
            available_space: if is_first { available_space } else { None },
            sequence_id: current_seq,
            is_first,
            is_last: true,
            error: None,
        };
        crate::events::emit_directory_chunk(&app, final_payload);
    }

    Ok(())
}

#[tauri::command]
pub async fn set_panel_path(
    panel_id: String,
    path: String,
    sort_key: String,
    sort_dir: String,
    sort_grouped: bool,
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    vfs: State<'_, VfsRouter>,
) -> AppResult<()> {
    validate_path(&path)?;
    // Sprawdzenie poprawności ścieżki w VFS robi list_dir (lub get_metadata)
    // Pomijamy walidację dla ścieżek zdalnych (ftp://, smb://), aby opóźnienie sieciowe nie zamykało panelu
    let should_validate = path.starts_with("local://") || !path.contains("://");
    if should_validate {
        if vfs.get_metadata(&path).await.is_err() {
            return Err(AppError::Other(format!(
                "Niepoprawna ścieżka lub brak dostępu: {}",
                path
            )));
        }
        let clean_path = path.replace("local://", "");
        let disks = state.shared_disks.read().await;
        if let Ok(abs_path) = std::fs::canonicalize(&clean_path) {
            if is_path_within_mounted_drives(&abs_path, &disks) {
                #[cfg(desktop)]
                {
                    let _ = app.asset_protocol_scope().allow_directory(&abs_path, false);
                    let _ = app
                        .asset_protocol_scope()
                        .allow_directory(std::path::Path::new(&clean_path), false);
                }
            }
        }
    }

    state
        .watcher_manager
        .set_watcher(panel_id, path, sort_key, sort_dir, sort_grouped)
        .await
        .map_err(|e| AppError::Other(e.to_string()))?;

    Ok(())
}

#[tauri::command]
pub async fn unwatch_panel(panel_id: String, state: State<'_, AppState>) -> AppResult<()> {
    state.watcher_manager.remove_watcher(&panel_id).await;
    Ok(())
}

/// Funkcja pomocnicza – odczytuje zawartość katalogu przez VFS
async fn read_directory(
    path: &str,
    sort_key: &str,
    sort_dir: &str,
    sort_grouped: bool,
    vfs: &VfsRouter,
) -> AppResult<Vec<DirectoryEntry>> {
    let mut rx = vfs.list_dir(path, sort_key, sort_dir, sort_grouped).await?;
    let mut entries = Vec::new();
    while let Some(chunk_res) = rx.recv().await {
        entries.extend(chunk_res?);
    }
    Ok(entries)
}

#[tauri::command]
pub async fn list_directory(
    app_handle: tauri::AppHandle,
    path: String,
    sort_key: Option<String>,
    sort_dir: Option<String>,
    sort_grouped: Option<bool>,
    vfs: State<'_, VfsRouter>,
    state: State<'_, AppState>,
) -> AppResult<Vec<DirectoryEntry>> {
    validate_path(&path)?;
    // ✅ Dynamicznie pozwalamy na dostęp do plików w tym katalogu (np. dla SVG) dla ścieżek lokalnych
    // Security: walidujemy czy ścieżka mieści się w granicach zamontowanych dysków
    if !path.contains("://") || path.starts_with("local://") {
        let clean_path = path.replace("local://", "");
        let disks = state.shared_disks.read().await;
        if let Ok(abs_path) = std::fs::canonicalize(&clean_path) {
            if is_path_within_mounted_drives(&abs_path, &disks) {
                #[cfg(desktop)]
                {
                    let _ = app_handle
                        .asset_protocol_scope()
                        .allow_directory(&abs_path, false);
                    let _ = app_handle
                        .asset_protocol_scope()
                        .allow_directory(std::path::Path::new(&clean_path), false);
                }
            }
        }
    }

    let sk = sort_key.unwrap_or_else(|| "name".to_string());
    let sd = sort_dir.unwrap_or_else(|| "asc".to_string());
    let sg = sort_grouped.unwrap_or(true);

    // używamy dokładnie tej samej logiki co panele
    read_directory(&path, &sk, &sd, sg, &vfs).await
}

/// Security: sprawdza czy ścieżka mieści się w granicach zamontowanych dysków.
/// Zapobiega path traversal (np. dostep do C:\Windows\System32 z frontendu).
fn is_path_within_mounted_drives(path: &std::path::Path, disks: &sysinfo::Disks) -> bool {
    let path_str = path.to_string_lossy();
    let stripped = path_str.strip_prefix(r"\\?\").unwrap_or(&path_str);
    #[cfg(windows)]
    let check_lower = stripped.to_lowercase();
    #[cfg(not(windows))]
    let check_path = std::path::Path::new(stripped);

    for disk in disks.list() {
        #[cfg(windows)]
        {
            let mount = disk.mount_point().to_string_lossy().to_lowercase();
            if check_lower.starts_with(&mount) {
                return true;
            }
        }
        #[cfg(not(windows))]
        {
            if check_path.starts_with(disk.mount_point()) {
                return true;
            }
        }
    }
    false
}
