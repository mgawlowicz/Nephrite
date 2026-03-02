use crate::core::fs::storage_analyzer;

#[tauri::command]
pub async fn scan_drive_categories(mount_point: String, force_refresh: bool) -> Result<storage_analyzer::StorageScanResult, String> {
    // Run the blocking I/O walk on a dedicated thread so the async runtime stays responsive
    tokio::task::spawn_blocking(move || storage_analyzer::analyze_storage(&mount_point, force_refresh))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
        .and_then(|res| Ok(res))
}
