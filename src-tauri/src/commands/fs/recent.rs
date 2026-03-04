use tauri::{command, State};
use crate::core::recent::{self};
use crate::models::DirectoryEntry;
use crate::core::vfs::VfsRouter;

#[command]
pub fn log_recent_activity(path: String, is_dir: bool) {
    // Log if it's a virtual path or if it exists on local disk
    if path.contains("://") || std::path::PathBuf::from(&path).exists() {
        recent::log_access(&path, is_dir);
    }
}

#[command]
pub async fn get_recent_activity(router: State<'_, VfsRouter>) -> Result<Vec<DirectoryEntry>, String> {
    let top_items = recent::get_top_items();
    let mut results = Vec::new();
    
    for item in top_items {
        // Use the VFS router to resolve any path (local or virtual)
        if let Ok(entry) = router.get_entry(&item.path).await {
            results.push(entry);
        }
    }
    
    Ok(results)
}
