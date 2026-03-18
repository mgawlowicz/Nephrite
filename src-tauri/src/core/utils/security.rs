use crate::error::{AppError, AppResult};
use std::path::Path;

/// Validates that a path is safe to use.
/// For a file manager, "safe" means it's a valid path and doesn't use `..`
/// to traverse beyond what may be intended components (preventing traversal attacks).
pub fn validate_path(path: &str) -> AppResult<()> {
    // 1. Basic empty check
    if path.trim().is_empty() {
        return Err(AppError::Vfs("Path cannot be empty".to_string()));
    }

    // 2. Traversal check: reject any path containing ".." components
    let components = Path::new(path).components();
    for component in components {
        if let std::path::Component::ParentDir = component {
            return Err(AppError::Vfs("Path traversal (..) is not allowed for security reasons. Use absolute paths.".to_string()));
        }
    }

    Ok(())
}
