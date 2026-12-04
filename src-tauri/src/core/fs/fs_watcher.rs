use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::{collections::HashMap, path::Path, sync::Arc, time::Duration};
use tauri::{AppHandle, Manager};
use tokio::sync::{mpsc, Mutex};
use tokio::time::sleep;

use crate::core::fs::disk_manager::get_available_space_from_disks;
use crate::core::vfs::VfsRouter;
use crate::events::emit_directory_changed;
use crate::models::DirectoryChangedPayload;

/// Manages file system watchers for active panels.
/// Incorporates Tokio async tasks and debouncing to prevent event flooding.
pub struct FsWatcherManager {
    watchers: Arc<Mutex<HashMap<String, WatcherState>>>,
    pub sequences: Arc<Mutex<HashMap<String, u64>>>,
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
            sequences: Arc::new(Mutex::new(HashMap::new())),
            app_handle,
        }
    }

    pub async fn get_next_sequence(&self, panel_id: &str) -> u64 {
        let mut seq_guard = self.sequences.lock().await;
        let seq = seq_guard.entry(panel_id.to_string()).or_insert(0);
        *seq += 1;
        *seq
    }

    pub async fn is_sequence_current(&self, panel_id: &str, seq: u64) -> bool {
        let lock = self.sequences.lock().await;
        lock.get(panel_id).map(|&s| s == seq).unwrap_or(false)
    }

    pub async fn get_active_paths(&self) -> Vec<(String, String, u64)> {
        let watchers = self.watchers.lock().await;
        let sequences = self.sequences.lock().await;
        watchers
            .iter()
            .map(|(panel_id, state)| {
                let seq = sequences.get(panel_id).cloned().unwrap_or(0);
                (panel_id.clone(), state.path.clone(), seq)
            })
            .collect()
    }

    pub async fn remove_watcher(&self, panel_id: &str) {
        {
            let mut seq_guard = self.sequences.lock().await;
            let seq = seq_guard.entry(panel_id.to_string()).or_insert(0);
            *seq += 1;
        }
        let mut watchers_guard = self.watchers.lock().await;
        watchers_guard.remove(panel_id);
    }

    pub async fn set_watcher(
        &self,
        panel_id: String,
        path: String,
        sort_key: String,
        sort_dir: String,
        sort_grouped: bool,
    ) -> Result<(), String> {
        // 1. Manage sequence ID
        let current_seq = self.get_next_sequence(&panel_id).await;

        // 2. Clear old watcher (fast lock)
        {
            let mut watchers_guard = self.watchers.lock().await;
            watchers_guard.remove(&panel_id);
        }

        let app_handle = self.app_handle.clone();
        let (tx, mut rx) = mpsc::channel::<notify::Result<Event>>(32);
        let tx_clone = tx.clone();
        let mut watcher: RecommendedWatcher = notify::recommended_watcher(move |res| {
            let _ = tx_clone.blocking_send(res);
        })
        .map_err(|e| e.to_string())?;

        if path.starts_with("local://") || !path.contains("://") {
            let local_path = path.replace("local://", "");
            watcher
                .watch(Path::new(&local_path), RecursiveMode::NonRecursive)
                .map_err(|e| e.to_string())?;
        }

        let panel_id_for_task = panel_id.clone();
        let path_for_task = path.clone();
        let sort_key_for_task = sort_key.clone();
        let sort_dir_for_task = sort_dir.clone();
        let sort_grouped_for_task = sort_grouped;
        let seq_map_clone = self.sequences.clone();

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
                        pending_update = false;
                        let is_current = {
                            let lock = seq_map_clone.lock().await;
                            lock.get(&panel_id_for_task).map(|&s| s == current_seq).unwrap_or(false)
                        };
                        if !is_current { break; }

                        let vfs = app_handle.state::<VfsRouter>();
                        let should_validate = path_for_task.starts_with("local://") || !path_for_task.contains("://");
                        if should_validate && vfs.get_metadata(&path_for_task).await.is_err() {
                            let payload = DirectoryChangedPayload {
                                panel_id: panel_id_for_task.clone(),
                                path: path_for_task.clone(),
                                entries: vec![],
                                available_space: None,
                                sequence_id: current_seq,
                                error: Some("Path no longer exists".to_string()),
                            };
                            emit_directory_changed(&app_handle, payload);
                            break;
                        }

                        if let Ok(mut rx) = vfs.list_dir(&path_for_task, &sort_key_for_task, &sort_dir_for_task, sort_grouped_for_task).await {
                            let available_space = if !path_for_task.contains("://") || path_for_task.starts_with("local://") {
                                let clean_path = path_for_task.replace("local://", "");
                                let state = app_handle.state::<crate::commands::fs::directory::AppState>();
                                let disks = state.shared_disks.read().await;
                                get_available_space_from_disks(&disks, &clean_path)
                            } else { None };

                            let mut is_first = true;
                            while let Some(chunk_res) = rx.recv().await {
                                let is_current = {
                                    let lock = seq_map_clone.lock().await;
                                    lock.get(&panel_id_for_task).map(|&s| s == current_seq).unwrap_or(false)
                                };
                                if !is_current { break; }

                                if let Ok(chunk) = chunk_res {
                                    let payload = crate::models::DirectoryChunkPayload {
                                        panel_id: panel_id_for_task.clone(),
                                        path: path_for_task.clone(),
                                        chunk,
                                        available_space: if is_first { available_space } else { None },
                                        sequence_id: current_seq,
                                        is_first,
                                        is_last: false,
                                        error: None,
                                    };
                                    crate::events::emit_directory_chunk(&app_handle, payload);
                                    is_first = false;
                                }
                            }

                            let is_current = {
                                let lock = seq_map_clone.lock().await;
                                lock.get(&panel_id_for_task).map(|&s| s == current_seq).unwrap_or(false)
                            };
                            if is_current {
                                let final_payload = crate::models::DirectoryChunkPayload {
                                    panel_id: panel_id_for_task.clone(),
                                    path: path_for_task.clone(),
                                    chunk: vec![],
                                    available_space: if is_first { available_space } else { None },
                                    sequence_id: current_seq,
                                    is_first,
                                    is_last: true,
                                    error: None,
                                };
                                crate::events::emit_directory_chunk(&app_handle, final_payload);
                            } else {
                                break;
                            }
                        }
                    }
                    else => { break; }
                }
            }
        });

        // Emit initial content outside the lock
        let vfs = self.app_handle.state::<VfsRouter>();
        if let Ok(mut rx) = vfs.list_dir(&path, &sort_key, &sort_dir, sort_grouped).await {
            let available_space = if !path.contains("://") || path.starts_with("local://") {
                let clean_path = path.replace("local://", "");
                let state = self.app_handle.state::<crate::commands::fs::directory::AppState>();
                let disks = state.shared_disks.read().await;
                get_available_space_from_disks(&disks, &clean_path)
            } else { None };

            let mut is_first = true;
            while let Some(chunk_res) = rx.recv().await {
                let is_current = {
                    let lock = self.sequences.lock().await;
                    lock.get(&panel_id).map(|&s| s == current_seq).unwrap_or(false)
                };
                if !is_current { break; }

                if let Ok(chunk) = chunk_res {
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
                    crate::events::emit_directory_chunk(&self.app_handle, payload);
                    is_first = false;
                }
            }

            let is_current = {
                let lock = self.sequences.lock().await;
                lock.get(&panel_id).map(|&s| s == current_seq).unwrap_or(false)
            };
            if is_current {
                let final_payload = crate::models::DirectoryChunkPayload {
                    panel_id: panel_id.clone(),
                    path: path.clone(),
                    chunk: vec![],
                    available_space: if is_first { available_space } else { None },
                    sequence_id: current_seq,
                    is_first,
                    is_last: true,
                    error: None,
                };
                crate::events::emit_directory_chunk(&self.app_handle, final_payload);
            }
        }

        // 3. Store the new watcher (fast lock)
        {
            let is_current = {
                let lock = self.sequences.lock().await;
                lock.get(&panel_id).map(|&s| s == current_seq).unwrap_or(false)
            };
            if is_current {
                let mut watchers_guard = self.watchers.lock().await;
                watchers_guard.insert(panel_id, WatcherState { _watcher: watcher, path });
            }
        }

        Ok(())
    }
}
