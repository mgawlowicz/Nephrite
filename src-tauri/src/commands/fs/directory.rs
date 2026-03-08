use crate::models::{DirectoryEntry, DirectoryChangedPayload};
use crate::core::sys::event_bus::emit_directory_changed;
use crate::core::fs::fs_watcher::FsWatcherManager;
use crate::core::vfs::VfsRouter;
use tauri::Manager;
use tauri::State;

use crate::core::collections::watcher::CollectionWatcherManager;

/// Globalny stan aplikacji – manager watcherów
pub struct AppState {
    pub watcher_manager: FsWatcherManager,
    pub collection_watcher: CollectionWatcherManager,
}

use crate::core::fs::disk_manager::get_available_space;

#[tauri::command]
pub async fn open_directory(
    panel_id: String, 
    path: String, 
    sort_key: String, 
    sort_dir: String, 
    sort_grouped: bool,
    app: tauri::AppHandle, 
    vfs: State<'_, VfsRouter>
) -> Result<(), String> {

    // Odczyt katalogu przez VFS (VFS sam waliduje czy ścieżka istnieje i czy to katalog)
    let entries = read_directory(&path, &sort_key, &sort_dir, sort_grouped, &vfs).await?;
    
    // Pobieranie wolnego miejsca na dysku (jeśli ścieżka lokalna)
    let available_space = if !path.contains("://") || path.starts_with("local://") {
        let clean_path = path.replace("local://", "");
        get_available_space(&clean_path)
    } else {
        None
    };

    let payload = DirectoryChangedPayload {
        panel_id,
        path: path.clone(),
        entries,
        available_space,
    };

    // ✅ Dynamicznie rozszerzamy uprawnienia dla protokołu assetów tylko dla lokalnych ścieżek
    if !path.contains("://") || path.starts_with("local://") {
        let clean_path = path.replace("local://", "");
        if let Ok(abs_path) = std::fs::canonicalize(clean_path) {
            #[cfg(desktop)]
            let _ = app.asset_protocol_scope().allow_directory(&abs_path, true);
        }
    }

    emit_directory_changed(&app, payload);

    Ok(())
}

#[tauri::command]
pub async fn set_panel_path(
    panel_id: String,
    path: String,
    sort_key: String,
    sort_dir: String,
    sort_grouped: bool,
    state: tauri::State<'_, AppState>,
    vfs: State<'_, VfsRouter>
) -> Result<(), String> {
    // Sprawdzenie poprawności ścieżki w VFS robi list_dir (lub get_metadata)
    // Pomijamy walidację dla ścieżek zdalnych (ftp://, smb://), aby opóźnienie sieciowe nie zamykało panelu
    let should_validate = path.starts_with("local://") || !path.contains("://");
    if should_validate && vfs.get_metadata(&path).await.is_err() {
         return Err(format!("Niepoprawna ścieżka lub brak dostępu: {}", path));
    }

    state.watcher_manager
        .set_watcher(panel_id, path, sort_key, sort_dir, sort_grouped)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Funkcja pomocnicza – odczytuje zawartość katalogu przez VFS
async fn read_directory(path: &str, sort_key: &str, sort_dir: &str, sort_grouped: bool, vfs: &VfsRouter) -> Result<Vec<DirectoryEntry>, String> {
    vfs.list_dir(path, sort_key, sort_dir, sort_grouped).await
}

#[tauri::command]
pub async fn list_directory(
    app_handle: tauri::AppHandle, 
    path: String, 
    sort_key: Option<String>, 
    sort_dir: Option<String>, 
    sort_grouped: Option<bool>,
    vfs: State<'_, VfsRouter>
) -> Result<Vec<DirectoryEntry>, String> {

    // ✅ Dynamicznie pozwalamy na dostęp do plików w tym katalogu (np. dla SVG) dla ścieżek lokalnych
    if !path.contains("://") || path.starts_with("local://") {
        let clean_path = path.replace("local://", "");
        if let Ok(abs_path) = std::fs::canonicalize(clean_path) {
            #[cfg(desktop)]
            let _ = app_handle.asset_protocol_scope().allow_directory(&abs_path, true);
        }
    }

    let sk = sort_key.unwrap_or_else(|| "name".to_string());
    let sd = sort_dir.unwrap_or_else(|| "asc".to_string());
    let sg = sort_grouped.unwrap_or(true);

    // używamy dokładnie tej samej logiki co panele
    read_directory(&path, &sk, &sd, sg, &vfs).await
}
