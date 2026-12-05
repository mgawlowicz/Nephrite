use std::sync::Arc;
use tauri::{AppHandle, Manager, State};

use crate::core::db::collections_repo::{AddCollectionItemInput, CollectionItemRecord, LocationRecord};
use crate::core::db::Database;
use crate::models::CollectionEntry;

/// Domyślna lista ulubionych (gdy baza jeszcze nie zawiera kolekcji)
pub(crate) fn default_collections(app: &AppHandle) -> Vec<CollectionEntry> {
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

/// 🔹 Komenda Tauri: załaduj collections (dla frontu)
#[tauri::command]
pub fn load_collections(db: State<'_, Arc<Database>>) -> Result<Vec<CollectionEntry>, String> {
    db.list_collections().map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: zapisz cały zestaw collections (dla frontu)
#[tauri::command]
pub fn save_collections(
    db: State<'_, Arc<Database>>,
    collections: Vec<CollectionEntry>,
) -> Result<(), String> {
    db.replace_all_collections(&collections)
        .map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: dodaj lub zaktualizuj kolekcję
#[tauri::command]
pub fn add_collection(
    db: State<'_, Arc<Database>>,
    entry: CollectionEntry,
) -> Result<Vec<CollectionEntry>, String> {
    db.upsert_collection(&entry).map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: usuń collection po id
#[tauri::command]
pub fn remove_collection(
    db: State<'_, Arc<Database>>,
    id: String,
) -> Result<Vec<CollectionEntry>, String> {
    db.delete_collection(&id).map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: dodaj elementy (lokalne/FTP) do kolekcji
#[tauri::command]
pub fn add_collection_items(
    db: State<'_, Arc<Database>>,
    collection_id: String,
    items: Vec<AddCollectionItemInput>,
) -> Result<Vec<CollectionEntry>, String> {
    db.add_items_to_collection(&collection_id, &items)
        .map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: usuń element po URI z kolekcji
#[tauri::command]
pub fn remove_collection_item(
    db: State<'_, Arc<Database>>,
    collection_id: String,
    uri: String,
) -> Result<Vec<CollectionEntry>, String> {
    db.remove_item_from_collection(&collection_id, &uri)
        .map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: pobierz szczegółowe rekordy elementów kolekcji (z lokalizacją i cache offline)
#[tauri::command]
pub fn get_collection_items(
    db: State<'_, Arc<Database>>,
    collection_id: String,
) -> Result<Vec<CollectionItemRecord>, String> {
    db.get_collection_items(&collection_id)
        .map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: lista zarejestrowanych lokalizacji (dyski, FTP, przyszłe urządzenia)
#[tauri::command]
pub fn list_locations(db: State<'_, Arc<Database>>) -> Result<Vec<LocationRecord>, String> {
    db.list_locations().map_err(|e| e.to_string())
}

/// 🔹 Komenda Tauri: rejestruje kolekcje w WatcherManagerze (co aktywuje skan)
#[tauri::command]
pub async fn scan_collection(
    _app: AppHandle,
    id: String,
    paths: Vec<String>,
    state: tauri::State<'_, crate::commands::fs::directory::AppState>,
) -> Result<(), String> {
    state
        .collection_watcher
        .register_collection(id, paths)
        .await
        .map_err(|e| e.to_string())?;

    Ok(())
}
