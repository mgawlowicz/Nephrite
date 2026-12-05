use std::sync::Arc;
use tauri::{App, Listener, Manager};
use tokio::sync::RwLock;

use crate::commands::fs::directory::AppState;
use crate::core::collections::watcher::CollectionWatcherManager;
use crate::core::fs::background_workers;
use crate::core::fs::disk_manager;
use crate::core::fs::fs_watcher::FsWatcherManager;
use crate::core::vfs::VfsRouter;
use crate::events;

pub fn init(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    // 0. Inicjalizacja ujednoliconych ścieżek aplikacji przed odczytem stanu
    crate::core::app_paths::init(app);

    // 0.5. Inicjalizacja bazy SQLite i jednorazowa migracja kolekcji
    let db = Arc::new(crate::core::db::Database::open_default()?);
    let legacy_json = app
        .path()
        .app_config_dir()
        .ok()
        .map(|d| d.join("collections.json"));
    db.migrate_from_json_or_defaults(
        legacy_json.as_deref(),
        crate::commands::collections::default_collections(app.handle()),
    )?;
    app.manage(db.clone());

    // 1. Ładowanie stanu "Recent"
    crate::core::recent::load_state();

    let app_handle = app.handle().clone();
    let window = app
        .get_webview_window("main")
        .ok_or("Main window not found")?;

    // Developer tools
    #[cfg(debug_assertions)]
    window.open_devtools();

    // 2. Rejestracja VfsRouter
    let vfs_router = VfsRouter::new(db.clone());
    app.manage(vfs_router);

    // 3. Rejestracja AppState z współdzielonymi dyskami
    let shared_disks = Arc::new(RwLock::new(sysinfo::Disks::new()));
    app.manage(AppState {
        watcher_manager: FsWatcherManager::new(app_handle.clone()),
        collection_watcher: CollectionWatcherManager::new(app_handle.clone()),
        shared_disks: shared_disks.clone(),
    });

    // 4. Obsługa zdarzenia "frontend-ready" (początkowa lista dysków)
    let app_handle_for_event = app_handle.clone();
    let shared_disks_for_load = shared_disks.clone();
    window.listen("frontend-ready", move |_| {
        let app_handle_clone = app_handle_for_event.clone();
        let shared_disks_clone = shared_disks_for_load.clone();
        tauri::async_runtime::spawn(async move {
            let mut disks = shared_disks_clone.write().await;
            let disk_list = disk_manager::get_disks(&mut disks);
            events::emit_disk_list(&app_handle_clone, disk_list);
        });
    });

    // 5. Uruchomienie workerów tła (polling dysków, walidacja paneli)
    background_workers::start_disk_polling(app_handle, shared_disks);

    Ok(())
}
