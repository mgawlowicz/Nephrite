use std::fs;

/// Sprawdza atrybuty ścieżki (czy jest to folder systemowy i czy nie rzuca błędu dostępu)
/// Zwraca krotkę: (is_system, is_restricted)
pub fn check_folder_security(path: &str, metadata: &fs::Metadata) -> (bool, bool) {
    let mut is_system = false;
    let mut is_restricted = false;

    // Pobranie atrybutów OS
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        let attrs = metadata.file_attributes();
        // FILE_ATTRIBUTE_SYSTEM = 4
        if (attrs & 4) != 0 {
            is_system = true;
        }

        // Only probe handle access for system directories (e.g. PerfLogs, System Volume Information)
        // to avoid per-file CreateFileW/CloseHandle syscalls during normal directory listings.
        if is_system && metadata.is_dir() {
            use crate::core::sys::windows_fs;
            if !windows_fs::check_access_windows(path) {
                is_restricted = true;
            }
        }
    }

    #[cfg(unix)]
    {
        use std::path::Path;
        let p = Path::new(path);
        if let Some(name) = p.file_name() {
            if name.to_string_lossy().starts_with('.') {
                is_system = true;
            }
        }
    }

    (is_system, is_restricted)
}
