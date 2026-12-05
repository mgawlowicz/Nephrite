use crate::core::collections::scanner::scan_directory;
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::{collections::HashMap, path::Path, sync::Arc, time::Duration};
use tauri::AppHandle;
use tokio::sync::{mpsc, Mutex};
use tokio::time::sleep;

pub struct CollectionWatcherManager {
    watchers: Arc<Mutex<HashMap<String, WatcherState>>>,
    app_handle: AppHandle,
}

struct WatcherState {
    _watcher: RecommendedWatcher,
}

impl CollectionWatcherManager {
    pub fn new(app_handle: AppHandle) -> Self {
        Self {
            watchers: Arc::new(Mutex::new(HashMap::new())),
            app_handle,
        }
    }

    pub async fn register_collection(
        &self,
        collection_id: String,
        paths: Vec<String>,
    ) -> Result<(), String> {
        let mut watchers_guard = self.watchers.lock().await;

        // Remove old watcher definition for this collection
        watchers_guard.remove(&collection_id);

        let app_handle = self.app_handle.clone();

        // Multi-producer, single-consumer channel for debouncer
        let (tx, mut rx) = mpsc::channel::<notify::Result<Event>>(100);

        let tx_clone = tx.clone();
        let mut watcher: RecommendedWatcher = notify::recommended_watcher(move |res| {
            let _ = tx_clone.try_send(res);
        })
        .map_err(|e| e.to_string())?;

        // Start watching all paths recursively
        for path in &paths {
            // we only support local paths for notify
            if path.starts_with("local://") || !path.contains("://") {
                let local_path = path.strip_prefix("local://").unwrap_or(path).to_string();
                if Path::new(&local_path).exists() {
                    let _ = watcher.watch(Path::new(&local_path), RecursiveMode::Recursive);
                }
            }
        }

        let cid_for_task = collection_id.clone();
        let paths_for_task = paths.clone();

        // Spawn Tokio Debouncer Task
        tokio::spawn(async move {
            let mut pending_update = true;
            let mut is_initial = true;

            loop {
                let delay = if is_initial {
                    Duration::from_millis(10)
                } else {
                    Duration::from_secs(3)
                };

                tokio::select! {
                    Some(event_res) = rx.recv() => {
                        if let Ok(_event) = event_res {
                            pending_update = true;
                            is_initial = false;
                        }
                    }
                    _ = sleep(delay), if pending_update => {
                        pending_update = false;
                        is_initial = false;

                        let paths_clone = paths_for_task.clone();
                        let cid_clone = cid_for_task.clone();
                        let app_clone = app_handle.clone();

                        // Move blocking I/O off the async worker thread to prevent lagging the whole app
                        let _ = tokio::task::spawn_blocking(move || {
                            let mut total_bytes: u128 = 0;
                            let mut total_files: u64 = 0;
                            let mut total_folders: u64 = 0;

                            for path in &paths_clone {
                                if path.contains("://") && !path.starts_with("local://") {
                                    continue;
                                }
                                let local_path = path.strip_prefix("local://").unwrap_or(path);
                                let p = Path::new(local_path);
                                match std::fs::metadata(p) {
                                    Ok(meta) if meta.is_file() => {
                                        total_files += 1;
                                        total_bytes += meta.len() as u128;
                                    }
                                    Ok(meta) if meta.is_dir() => {
                                        if let Ok(res) = scan_directory(local_path) {
                                            total_bytes += res.total_bytes_raw;
                                            total_files += res.file_count;
                                            total_folders += res.folder_count;
                                        }
                                    }
                                    _ => {}
                                }
                            }

                            #[derive(serde::Serialize, Clone)]
                            struct CollectionScanPayload {
                                id: String,
                                bytes: String,
                                files: u64,
                                folders: u64,
                            }

                            use tauri::Emitter;
                            let _ = app_clone.emit("collection-scan-complete", CollectionScanPayload {
                                id: cid_clone,
                                bytes: total_bytes.to_string(),
                                files: total_files,
                                folders: total_folders,
                            });
                        }).await;
                    }
                    else => {
                        // Channel dropped/closed
                        break;
                    }
                }
            }
        });

        watchers_guard.insert(
            collection_id,
            WatcherState {
                _watcher: watcher,
            },
        );

        Ok(())
    }
}
