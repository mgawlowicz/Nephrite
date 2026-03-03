// #![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

// use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
// use serde::Serialize;
// use std::{
//     collections::HashMap,
//     path::PathBuf,
//     sync::{Arc, Mutex},
//     time::Duration,
// };
// use sysinfo::Disks;
// use tauri::Emitter;
// use tauri::{AppHandle, State};
// use std::path::Path;
// use std::time::SystemTime;
// use tauri::command;
// use serde_json::json;



// #[derive(Default)]
// struct FsWatchStore {
//     watchers: HashMap<String, RecommendedWatcher>,
// }

// #[derive(Serialize, Clone)]
// struct FsChangePayload {
//     dir: String,
//     kind: String,
//     paths: Vec<String>,
// }

// #[tauri::command]
// fn list_dir(path: String) -> Result<Vec<serde_json::Value>, String> {
//     let mut out = Vec::new();
//     let dir_iter = std::fs::read_dir(&path).map_err(|e| e.to_string())?;

//     for entry in dir_iter {
//         let entry = entry.map_err(|e| e.to_string())?;
//         let meta = entry.metadata().map_err(|e| e.to_string())?;
//         let path_buf = entry.path();
//         let is_dir = meta.is_dir();

//         // Rozdziel nazwe i rozszerzenie
//         let (name, ext) = if is_dir {
//             (path_buf.file_name()
//                      .map(|n| n.to_string_lossy().to_string())
//                      .unwrap_or_default(),
//              None)
//         } else {
//             let name = path_buf.file_stem()
//                                .map(|s| s.to_string_lossy().to_string())
//                                .unwrap_or_default();
//             let ext = path_buf.extension()
//                               .map(|s| s.to_string_lossy().to_string());
//             (name, ext)
//         };

//         let size = if is_dir { 0 } else { meta.len() };
//         let modified = meta.modified()
//             .ok()
//             .map(|t| t.duration_since(std::time::SystemTime::UNIX_EPOCH).unwrap().as_secs());

//         out.push(serde_json::json!({
//             "path": path_buf.to_string_lossy(),
//             "is_dir": is_dir,
//             "name": name,
//             "ext": ext,
//             "size": size,
//             "modified": modified
//         }));
//     }

//     Ok(out)
// }

// #[tauri::command]
// fn start_watch_dir(
//     app: AppHandle,
//     path: String,
//     store: State<'_, Arc<Mutex<FsWatchStore>>>,
// ) -> Result<(), String> {
//     let abs = PathBuf::from(&path)
//         .canonicalize()
//         .map_err(|e| e.to_string())?;
//     let key = abs.to_string_lossy().to_string();

//     {
//         let s = store.lock().map_err(|_| "Poisoned lock")?;
//         if s.watchers.contains_key(&key) {
//             return Ok(());
//         }
//     }

//     let app_handle = app.clone();
//     let watch_path = abs.clone();

//     let mut watcher: RecommendedWatcher =
//         notify::recommended_watcher(move |res: Result<Event, notify::Error>| {
//             if let Ok(event) = res {
//                 println!("FS Event detected: {:?}", event);

//                 let kind = format!("{:?}", event.kind).to_lowercase();
//                 let paths: Vec<String> = event
//                     .paths
//                     .iter()
//                     .map(|p| p.to_string_lossy().to_string())
//                     .collect();

//                 println!("Event kind: {}, paths: {:?}", kind, paths);

//                 let payload = FsChangePayload {
//                     dir: watch_path.to_string_lossy().to_string(),
//                     kind,
//                     paths,
//                 };

//                 let _ = app_handle.emit("fs:changed", payload);
//             }
//         })
//         .map_err(|e| e.to_string())?;

//     watcher
//         .watch(&abs, RecursiveMode::NonRecursive)
//         .map_err(|e| e.to_string())?;

//     let mut s = store.lock().map_err(|_| "Poisoned lock")?;
//     s.watchers.insert(key, watcher);

//     Ok(())
// }



// #[tauri::command]
// fn stop_watch_dir(path: String, store: State<'_, Arc<Mutex<FsWatchStore>>>) -> Result<(), String> {
//     let abs = PathBuf::from(&path)
//         .canonicalize()
//         .map_err(|e| e.to_string())?;
//     let key = abs.to_string_lossy().to_string();

//     let mut s = store.lock().map_err(|_| "Poisoned lock")?;
//     if let Some(mut watcher) = s.watchers.remove(&key) {
//         let _ = watcher.unwatch(&abs);
//     }
//     Ok(())
// }

// /// NOWE: jawna komenda do pobrania aktualnej listy dysków (dla hydracji stanu startowego)
// #[tauri::command]
// fn list_drives() -> Vec<(String, bool)> {
//     let disks = Disks::new_with_refreshed_list();
//     let mut view = Vec::new();
//     for d in disks.list() {
//         let mount = d.mount_point().to_string_lossy().to_string();
//         let removable = d.is_removable();
//         view.push((mount, removable));
//     }
//     view
// }

// fn current_drives_view() -> Vec<(String, bool)> {
//     // Zamiast Disks::new_with_refreshed_list();
//     let mut disks = sysinfo::Disks::new();
//     disks.refresh_list();

//     let mut view = Vec::new();
//     for d in disks.list() {
//         let mount = d.mount_point().to_string_lossy().to_string();
//         let removable = d.is_removable();
//         view.push((mount, removable));
//     }
//     view
// }

// fn spawn_drives_watcher(app: AppHandle) {
//     std::thread::spawn(move || {
//         // 1) Emituj STAN POCZĄTKOWY niezależnie od porównania
//         let mut last: Vec<(String, bool)> = current_drives_view();
//         let _ = app.emit("drives:changed", &last);

//         loop {
//             // 2) Polling i porównanie jak wcześniej
//             let view = current_drives_view();

//             if view != last {
//                 last = view.clone();
//                 let _ = app.emit("drives:changed", &view);
//             }

//             std::thread::sleep(Duration::from_secs(2));
//         }
//     });
// }

// #[tauri::command]
// fn parent_dir(path: String) -> Option<String> {
//   let p = std::path::Path::new(&path);
//   match p.parent() {
//     Some(parent) => parent.to_str().map(|s| s.to_string()),
//     None => None,
//   }
// }

// fn main() {
//     tauri::Builder::default()
//         .plugin(tauri_plugin_os::init())
//         .manage(Arc::new(Mutex::new(FsWatchStore::default())))
//         .setup(|app| {
//             // start watcherów dysków
//             spawn_drives_watcher(app.handle().clone());
//             Ok(())
//         })
//         .invoke_handler(tauri::generate_handler![
//             list_dir,
//             start_watch_dir,
//             stop_watch_dir,
//             list_drives, // <- dodana komenda
//             parent_dir
//         ])
//         .run(tauri::generate_context!())
//         .expect("error while running tauri application");
// }


mod commands;
mod core;
mod models;

use tauri::Manager;

use commands::fs::directory::{open_directory, set_panel_path, AppState, list_directory};
use commands::fs::file_ops::{create_folder, create_file, rename_file, delete_file, get_extended_metadata, calculate_folder_size, calculate_file_hash, get_parent_path};
use commands::fs::clipboard::{set_clipboard, paste_clipboard};
use commands::fs::storage::scan_drive_categories;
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
            scan_drive_categories
        ])
        // Inicjalizacja globalnego stanu aplikacji
        .setup(|app| {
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
