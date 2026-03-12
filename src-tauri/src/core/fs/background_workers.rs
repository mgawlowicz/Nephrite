use crate::commands::fs::directory::AppState;
use crate::core::fs::disk_manager;
use crate::events;
use crate::models::DirectoryChangedPayload;
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Manager};
use tokio::sync::RwLock;

pub fn start_disk_polling(app_handle: AppHandle, shared_disks: Arc<RwLock<sysinfo::Disks>>) {
    tauri::async_runtime::spawn(async move {
        let mut last_disks = {
            let mut disks = shared_disks.write().await;
            disk_manager::get_disks(&mut disks)
        };
        loop {
            tokio::time::sleep(Duration::from_secs(5)).await;

            let current_disks = {
                let mut disks = shared_disks.write().await;
                disk_manager::get_disks(&mut disks)
            };

            if current_disks != last_disks {
                events::emit_disk_list(&app_handle, current_disks.clone());

                // ✅ Walidacja paneli z użyciem asynchronicznego wacher_manager'a
                let state = app_handle.state::<AppState>();
                for (panel_id, watcher_path, watcher_seq) in state.watcher_manager.get_active_paths().await {
                    let is_local =
                        watcher_path.starts_with("local://") || !watcher_path.contains("://");

                    if is_local {
                        let clean_path = watcher_path.replace("local://", "");
                        if !std::path::Path::new(&clean_path).exists() {
                            println!("Panel {} path no longer exists: {}", panel_id, watcher_path);
                            let payload = DirectoryChangedPayload {
                                panel_id: panel_id.clone(),
                                path: watcher_path,
                                entries: vec![],
                                available_space: None,
                                sequence_id: watcher_seq,
                            };
                            events::emit_directory_changed(&app_handle, payload);
                        }
                    }
                }

                last_disks = current_disks;
            }
        }
    });
}
