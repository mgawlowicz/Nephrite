use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::{collections::HashMap, path::Path, sync::Arc, time::Duration};
use tauri::{AppHandle, Manager};
use tokio::sync::{mpsc, Mutex};
use tokio::time::sleep;

use crate::core::fs::disk_manager::get_available_space;
use crate::core::vfs::VfsRouter;
use crate::events::emit_directory_changed;
use crate::models::DirectoryChangedPayload;

/// Manages file system watchers for active panels.
/// Incorporates Tokio async tasks and debouncing to prevent event flooding.
pub struct FsWatcherManager {
    watchers: Arc<Mutex<HashMap<String, WatcherState>>>,
    app_handle: AppHandle,
}

struct WatcherState {
    _watcher: RecommendedWatcher, // Kept alive to continue watching
    path: String,
}

impl FsWatcherManager {
    pub fn new(app_handle: AppHandle) -> Self {
        Self {
            watchers: Arc::new(Mutex::new(HashMap::new())),
            app_handle,
        }
    }

    pub async fn get_active_paths(&self) -> Vec<(String, String)> {
        let watchers = self.watchers.lock().await;
        watchers
            .iter()
            .map(|(panel_id, state)| (panel_id.clone(), state.path.clone()))
            .collect()
    }

    pub async fn set_watcher(
        &self,
        panel_id: String,
        path: String,
        sort_key: String,
        sort_dir: String,
        sort_grouped: bool,
    ) -> Result<(), String> {
        let mut watchers_guard = self.watchers.lock().await;

        // Remove old watcher if exists
        watchers_guard.remove(&panel_id);

        let app_handle = self.app_handle.clone();

        // Create an async channel for notify events
        let (tx, mut rx) = mpsc::channel::<notify::Result<Event>>(32);

        // The notify crate still uses a synchronous callback, but we can bridge it to Tokio using mpsc::Sender::blocking_send
        let tx_clone = tx.clone();
        let mut watcher: RecommendedWatcher = notify::recommended_watcher(move |res| {
            // Using blocking_send is safe here because the channel is bounded and rarely fills up instantly
            let _ = tx_clone.blocking_send(res);
        })
        .map_err(|e| e.to_string())?;

        // Start watching the directory. Warning: this only works for local paths safely right now.
        // We strip local:// if present, otherwise assume it's a raw path.
        if path.starts_with("local://") || !path.contains("://") {
            let local_path = path.replace("local://", "");
            watcher
                .watch(Path::new(&local_path), RecursiveMode::NonRecursive)
                .map_err(|e| e.to_string())?;
        } else {
            // For FTP/Remote, we don't support OS-level watching yet.
            // We can later implement a Polling watcher here if needed.
        }

        let panel_id_for_task = panel_id.clone();
        let path_for_task = path.clone();
        let sort_key_for_task = sort_key.clone();
        let sort_dir_for_task = sort_dir.clone();
        let sort_grouped_for_task = sort_grouped;

        // Spawn a Tokio task dedicated to debouncing and processing events for this specific panel
        tokio::spawn(async move {
            let mut pending_update = false;

            loop {
                tokio::select! {
                    Some(event_res) = rx.recv() => {
                        if let Ok(_event) = event_res {
                            pending_update = true;
                        }
                    }
                    _ = sleep(Duration::from_millis(150)), if pending_update => {
                        // Debounce triggered: process the update
                        pending_update = false;

                        // Grab VFS from state
                        let vfs = app_handle.state::<VfsRouter>();

                        // Validate existence via VFS - skip for remote paths to avoid "path no longer exists" during lag
                        let should_validate = path_for_task.starts_with("local://") || !path_for_task.contains("://");

                        if should_validate && vfs.get_metadata(&path_for_task).await.is_err() {
                            println!("Panel {} path no longer exists (Local FS): {}", panel_id_for_task, path_for_task);
                            let payload = DirectoryChangedPayload {
                                panel_id: panel_id_for_task.clone(),
                                path: path_for_task.clone(),
                                entries: vec![],
                                available_space: None,
                            };
                            emit_directory_changed(&app_handle, payload);
                            break; // Kill task
                        }

                        // Fetch updated directory list
                        if let Ok(mut rx) = vfs.list_dir(&path_for_task, &sort_key_for_task, &sort_dir_for_task, sort_grouped_for_task).await {
                            let available_space = if !path_for_task.contains("://") || path_for_task.starts_with("local://") {
                                let clean_path = path_for_task.replace("local://", "");
                                get_available_space(&clean_path)
                            } else {
                                None
                            };

                            let mut is_first = true;
                            while let Some(chunk_res) = rx.recv().await {
                                if let Ok(chunk) = chunk_res {
                                    let payload = crate::models::DirectoryChunkPayload {
                                        panel_id: panel_id_for_task.clone(),
                                        path: path_for_task.clone(),
                                        chunk,
                                        available_space: if is_first { available_space } else { None },
                                        is_last: false,
                                    };
                                    crate::events::emit_directory_chunk(&app_handle, payload);
                                    is_first = false;
                                }
                            }

                            let final_payload = crate::models::DirectoryChunkPayload {
                                panel_id: panel_id_for_task.clone(),
                                path: path_for_task.clone(),
                                chunk: vec![],
                                available_space: if is_first { available_space } else { None },
                                is_last: true,
                            };
                            crate::events::emit_directory_chunk(&app_handle, final_payload);
                        }
                    }
                    else => {
                        // Channel closed (watcher dropped)
                        break;
                    }
                }
            }
        });

        // Emit initial content immediately
        let vfs = self.app_handle.state::<VfsRouter>();
        if let Ok(mut rx) = vfs
            .list_dir(&path, &sort_key, &sort_dir, sort_grouped)
            .await
        {
            let available_space = if !path.contains("://") || path.starts_with("local://") {
                let clean_path = path.replace("local://", "");
                get_available_space(&clean_path)
            } else {
                None
            };

            let mut is_first = true;
            while let Some(chunk_res) = rx.recv().await {
                if let Ok(chunk) = chunk_res {
                    let payload = crate::models::DirectoryChunkPayload {
                        panel_id: panel_id.clone(),
                        path: path.clone(),
                        chunk,
                        available_space: if is_first { available_space } else { None },
                        is_last: false,
                    };
                    crate::events::emit_directory_chunk(&self.app_handle, payload);
                    is_first = false;
                }
            }

            let final_payload = crate::models::DirectoryChunkPayload {
                panel_id: panel_id.clone(),
                path: path.clone(),
                chunk: vec![],
                available_space: if is_first { available_space } else { None },
                is_last: true,
            };
            crate::events::emit_directory_chunk(&self.app_handle, final_payload);
        }

        // Store the watcher in the map
        watchers_guard.insert(
            panel_id,
            WatcherState {
                _watcher: watcher,
                path,
            },
        );

        Ok(())
    }
}
