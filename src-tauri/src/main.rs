
mod commands;
mod core;
mod models;

use tauri::Manager;

use commands::fs::directory::{open_directory, set_panel_path, AppState, list_directory};
use commands::fs::file_ops::{create_folder, create_file, rename_file, delete_file, get_extended_metadata, calculate_folder_size, calculate_file_hash, get_parent_path, open_terminal};
use commands::fs::clipboard::{set_clipboard, paste_clipboard};
use commands::fs::storage::scan_drive_categories;
use commands::fs::recent::{log_recent_activity, get_recent_activity};
use commands::ui::thumbnails::{get_thumbnail};
use commands::ui::system_shell::{reveal_in_explorer, open_file, open_with_dialog};
use commands::collections::{load_collections, save_collections, add_collection, remove_collection, scan_collection};
use commands::net::connections::{get_connections, save_connection, remove_connection, test_ftp_connection};

use tauri::Listener;
use core::fs::fs_watcher::FsWatcherManager;
use core::collections::watcher::CollectionWatcherManager;
use core::fs::disk_manager;
use core::sys::event_bus;
use crate::models::DirectoryChangedPayload;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init()) // ⬅️ TO JEST WAŻNE
        .plugin(tauri_plugin_os::init())
        // Rejestracja komend dostępnych dla frontendu
        .invoke_handler(tauri::generate_handler![
            open_directory,
            set_panel_path,
            list_directory,
            create_folder,
            create_file,
            rename_file,
            delete_file,
            set_clipboard,
            paste_clipboard,
            get_thumbnail,
            reveal_in_explorer,
            open_file,
            open_with_dialog,
            get_parent_path,
            load_collections,
            scan_collection,
            save_collections,
            add_collection,
            remove_collection,
            get_extended_metadata,
            calculate_folder_size,
            calculate_file_hash,
            get_connections,
            save_connection,
            remove_connection,
            test_ftp_connection,
            scan_drive_categories,
            log_recent_activity,
            get_recent_activity,
            open_terminal
        ])
        // Inicjalizacja globalnego stanu aplikacji
        .setup(|app| {
            crate::core::recent::load_state();
            let app_handle = app.handle().clone();
            let window = app.get_webview_window("main").unwrap();
            window.open_devtools();
            
            // ✅ Zarządzanie globalnym stanem VFS
            use core::vfs::VfsRouter;
            app.manage(VfsRouter::new(app_handle.clone()));

            // ✅ Zarządzanie globalnym stanem
            app.manage(AppState {
                watcher_manager: FsWatcherManager::new(app_handle.clone()),
                collection_watcher: CollectionWatcherManager::new(app_handle.clone()),
            });


            // ✅ Klon do pierwszego closure
            let app_handle_for_event = app_handle.clone();
            window.listen("frontend-ready", move |_| {
                let mut disks = sysinfo::Disks::new();
                let disk_list = disk_manager::get_disks(&mut disks);
                event_bus::emit_disk_list(&app_handle_for_event, disk_list);
            });

            // ✅ Klon do zadania asynchronicznego pollingu
            let app_handle_for_thread = app_handle.clone();            
            tauri::async_runtime::spawn(async move {
                let mut sys_disks = sysinfo::Disks::new();
                let mut last_disks = disk_manager::get_disks(&mut sys_disks);
                loop {
                    tokio::time::sleep(std::time::Duration::from_secs(5)).await;
                    let current_disks = disk_manager::get_disks(&mut sys_disks);
                    if current_disks != last_disks {
                        event_bus::emit_disk_list(&app_handle_for_thread, current_disks.clone());

                        // ✅ Walidacja paneli z użyciem asynchronicznego wacher_manager'a
                        let state = app_handle_for_thread.state::<AppState>();
                        for (panel_id, watcher_path) in state.watcher_manager.get_active_paths().await {
                            // Only validate local paths using std::fs. Remote paths are managed by their providers.
                            let is_local = watcher_path.starts_with("local://") || !watcher_path.contains("://");
                            
                            if is_local {
                                let clean_path = watcher_path.replace("local://", "");
                                if !std::path::Path::new(&clean_path).exists() {
                                    println!("Panel {} path no longer exists: {}", panel_id, watcher_path);
                                    let payload = DirectoryChangedPayload {
                                        panel_id: panel_id.clone(),
                                        path: watcher_path,
                                        entries: vec![],
                                        available_space: None,
                                    };
                                    event_bus::emit_directory_changed(&app_handle_for_thread, payload);
                                }
                            }
                        }

                        last_disks = current_disks;
                    }
                }
            });


            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
