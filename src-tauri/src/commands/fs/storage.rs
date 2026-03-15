use crate::core::fs::storage_analyzer;
use crate::core::cancellation::{register_operation, unregister_operation};

#[tauri::command]
pub async fn scan_drive_categories(
    mount_point: String,
    force_refresh: bool,
) -> Result<storage_analyzer::StorageScanResult, String> {
    let target_path = mount_point.clone();
    crate::core::cancellation::cancel_matching_operations(move |id| {
        id.starts_with("storage_scan:") && !id.ends_with(&target_path)
    });

    let op_id = format!("storage_scan:{}", mount_point);
    let cancel_flag = register_operation(&op_id);
    let op_id_cleanup = op_id.clone();

    // Run the blocking I/O walk on a dedicated thread so the async runtime stays responsive
    let result = tokio::task::spawn_blocking(move || {
        storage_analyzer::analyze_storage(&mount_point, force_refresh, cancel_flag)
    })
    .await
    .map_err(|e| format!("Task join error: {}", e))?;

    unregister_operation(&op_id_cleanup);
    result
}
