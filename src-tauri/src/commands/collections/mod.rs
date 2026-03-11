use std::fs;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};
use tauri::Manager;

static COLLECTIONS_LOCK: OnceLock<Mutex<()>> = OnceLock::new();

fn get_collections_lock() -> &'static Mutex<()> {
    COLLECTIONS_LOCK.get_or_init(|| Mutex::new(()))
}

use serde_json;
use tauri::AppHandle;

use crate::models::CollectionEntry;

/// Nazwa pliku z ulubionymi
const COLLECTIONS_FILE_NAME: &str = "collections.json";

/// Ścieżka do pliku z ulubionymi w katalogu konfiguracyjnym aplikacji
fn collections_file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let config_dir = app.path().app_config_dir().map_err(|e| e.to_string())?;

    fs::create_dir_all(&config_dir).map_err(|e| e.to_string())?;

    Ok(config_dir.join(COLLECTIONS_FILE_NAME))
}

/// Domyślna lista ulubionych (jeśli plik jeszcze nie istnieje)
fn default_collections(app: &AppHandle) -> Vec<CollectionEntry> {
    let mut defaults = Vec::new();

    let configs = [
        (
            "documents",
            "Documents",
            "/assets/outlined-icons/new-icons/file-text-fill.svg",
            "#939393",
        ),
        (
            "downloads",
            "Downloads",
            "/assets/outlined-icons/new-icons/download-fill.svg",
            "#939393",
        ),
        (
            "desktop",
            "Desktop",
            "/assets/outlined-icons/new-icons/folder-simple-fill.svg",
            "#939393",
        ),
    ];

    for (id, label, icon, color) in configs {
        let path_result = match id {
            "documents" => app.path().document_dir(),
            "downloads" => app.path().download_dir(),
            "desktop" => app.path().desktop_dir(),
            _ => continue,
        };

        if let Ok(path) = path_result {
            defaults.push(CollectionEntry {
                id: id.to_string(),
                paths: vec![path.to_string_lossy().to_string()],
                label: label.to_string(),
                icon: Some(icon.to_string()),
                color: Some(color.to_string()),
                is_dir: true,
                has_subdirs: true,
            });
        }
    }

    defaults
}

/// Wczytaj collections z pliku (używane wewnętrznie)
pub(crate) fn read_collections_from_disk(app: &AppHandle) -> Result<Vec<CollectionEntry>, String> {
    let path = collections_file_path(app)?;

    if !path.exists() {
        return Ok(default_collections(app));
    }

    let content = fs::read_to_string(&path).map_err(|e| e.to_string())?;

    // Attempt to parse as the new struct with `paths`
    // If it fails, we should handle migration from old format where `path` existed.
    // Setting up a straightforward parser matching first.
    let collections: Result<Vec<CollectionEntry>, _> = serde_json::from_str(&content);

    match collections {
        Ok(cols) => Ok(cols),
        Err(_) => {
            // Very simple hard-migration for existing files not compatible.
            // Better strategy: we can parse as serde_json::Value and migrate if `path` is clear.
            if let Ok(value) = serde_json::from_str::<serde_json::Value>(&content) {
                if let Some(arr) = value.as_array() {
                    let mut migrated = Vec::new();
                    for item in arr {
                        if let Some(obj) = item.as_object() {
                            let id = obj
                                .get("id")
                                .and_then(|v| v.as_str())
                                .unwrap_or("")
                                .to_string();
                            let label = obj
                                .get("label")
                                .and_then(|v| v.as_str())
                                .unwrap_or("")
                                .to_string();
                            let mut paths = Vec::new();
                            if let Some(path_val) = obj.get("path") {
                                if let Some(p) = path_val.as_str() {
                                    paths.push(p.to_string());
                                }
                            } else if let Some(paths_val) = obj.get("paths") {
                                if let Some(paths_arr) = paths_val.as_array() {
                                    for p in paths_arr {
                                        if let Some(ps) = p.as_str() {
                                            paths.push(ps.to_string());
                                        }
                                    }
                                }
                            }
                            let icon = obj
                                .get("icon")
                                .and_then(|v| v.as_str())
                                .map(|s| s.to_string());
                            let color = obj
                                .get("color")
                                .and_then(|v| v.as_str())
                                .map(|s| s.to_string());
                            let is_dir =
                                obj.get("is_dir").and_then(|v| v.as_bool()).unwrap_or(true);
                            let has_subdirs = obj
                                .get("has_subdirs")
                                .and_then(|v| v.as_bool())
                                .unwrap_or(true);

                            migrated.push(CollectionEntry {
                                id,
                                paths,
                                label,
                                icon,
                                color,
                                is_dir,
                                has_subdirs,
                            });
                        }
                    }
                    // Write back migrated data
                    let _ = write_collections_to_disk(app, &migrated);
                    return Ok(migrated);
                }
            }
            Ok(default_collections(app))
        }
    }
}

/// Zapisz collections do pliku (używane wewnętrznie)
fn write_collections_to_disk(
    app: &AppHandle,
    collections: &[CollectionEntry],
) -> Result<(), String> {
    let path = collections_file_path(app)?;
    let tmp_path = path.with_extension("json.tmp");
    let data = serde_json::to_string_pretty(collections).map_err(|e| e.to_string())?;
    fs::write(&tmp_path, data).map_err(|e| e.to_string())?;
    fs::rename(&tmp_path, &path).map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: załaduj collections (dla frontu)
#[tauri::command]
pub fn load_collections(app: AppHandle) -> Result<Vec<CollectionEntry>, String> {
    read_collections_from_disk(&app)
}

/// 🔹 Komenda Tauri: zapisz cały zestaw collections (dla frontu)
#[tauri::command]
pub fn save_collections(app: AppHandle, collections: Vec<CollectionEntry>) -> Result<(), String> {
    let _guard = get_collections_lock()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    if collections.len() > 10 {
        return Err("Maximum collection limit reached (10).".to_string());
    }
    write_collections_to_disk(&app, &collections)
}

/// 🔹 Komenda Tauri: dodaj jeden collection (opcjonalnie)
#[tauri::command]
pub fn add_collection(
    app: AppHandle,
    entry: CollectionEntry,
) -> Result<Vec<CollectionEntry>, String> {
    let _guard = get_collections_lock()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut collections = read_collections_from_disk(&app)?;

    // Jeśli kolekcja ma to samo id, zaktualizuj ją zamiast dodawać jako nową.
    if let Some(existing) = collections.iter_mut().find(|f| f.id == entry.id) {
        *existing = entry;
    } else {
        if collections.len() >= 10 {
            return Err(
                "Maximum collection limit reached (10). Cannot add new collection.".to_string(),
            );
        }
        collections.push(entry);
    }

    write_collections_to_disk(&app, &collections)?;

    Ok(collections)
}

/// 🔹 Komenda Tauri: usuń collection po id
#[tauri::command]
pub fn remove_collection(app: AppHandle, id: String) -> Result<Vec<CollectionEntry>, String> {
    let _guard = get_collections_lock()
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut collections = read_collections_from_disk(&app)?;
    collections.retain(|f| f.id != id);
    write_collections_to_disk(&app, &collections)?;
    Ok(collections)
}

/// 🔹 Komenda Tauri: rejestruje kolekcje w WatcherManagerze (co aktywuje skan)
#[tauri::command]
pub async fn scan_collection(
    _app: AppHandle,
    id: String,
    paths: Vec<String>,
    state: tauri::State<'_, crate::commands::fs::directory::AppState>,
) -> Result<(), String> {
    // Register the paths with root collection watcher.
    // The watcher debouncer will automatically trigger an initial scan
    // and emit the event after a few seconds of silence.
    state
        .collection_watcher
        .register_collection(id, paths)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}
