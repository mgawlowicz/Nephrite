use std::path::{Path, PathBuf};

/// Generates a unique path by appending an incremental counter
/// if a file or directory with the same name already exists.
pub fn generate_unique_path(parent: &Path, stem: &str, ext: &str) -> PathBuf {
    let mut target_path = if ext.is_empty() {
        parent.join(stem)
    } else {
        parent.join(format!("{}.{}", stem, ext))
    };

    let mut counter = 2;
    while std::fs::metadata(&target_path).is_ok() {
        let final_name = if ext.is_empty() {
            format!("{} ({})", stem, counter)
        } else {
            format!("{} ({}).{}", stem, counter, ext)
        };
        target_path = parent.join(final_name);
        counter += 1;
    }

    target_path
}
