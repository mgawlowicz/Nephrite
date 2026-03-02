use crate::core::fs::storage_analyzer;

#[tauri::command]
pub async fn scan_drive_categories(mount_point: String) -> Result<Vec<storage_analyzer::StorageCategory>, String> {
    // Run the blocking I/O walk on a dedicated thread so the async runtime stays responsive
    tokio::task::spawn_blocking(move || storage_analyzer::analyze_storage(&mount_point))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}
