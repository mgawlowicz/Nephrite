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
                last_disks = current_disks;
            }

            // ✅ Walidacja WSZYSTKICH aktywnych paneli (lokalnych i zdalnych)
            let state = app_handle.state::<AppState>();
            let vfs = app_handle.state::<crate::core::vfs::VfsRouter>();

            for (panel_id, watcher_path, watcher_seq) in state.watcher_manager.get_active_paths().await {
                // Dashboard is always valid
                if watcher_path.is_empty() {
                    continue;
                }

                if vfs.get_metadata(&watcher_path).await.is_err() {
                    println!("Panel {} path no longer exists: {}", panel_id, watcher_path);
                    let payload = DirectoryChangedPayload {
                        panel_id: panel_id.clone(),
                        path: watcher_path,
                        entries: vec![],
                        available_space: None,
                        sequence_id: watcher_seq,
                        error: Some("Path no longer exists".to_string()),
                    };
                    events::emit_directory_changed(&app_handle, payload);
                }
            }
        }
    });
}
