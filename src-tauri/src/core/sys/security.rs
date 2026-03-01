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
        
        // Czasami zablokowane foldery mają też atrybut FILE_ATTRIBUTE_OFFLINE (0x1000) lub inne blokady.
        // Najlepszym testem na "restricted" (brak uprawnień) jest po prostu próba odczytu zawartości.
        if metadata.is_dir() {
            if let Err(e) = fs::read_dir(path) {
                if e.kind() == std::io::ErrorKind::PermissionDenied {
                    is_restricted = true;
                }
            }
        }
    }

    #[cfg(unix)]
    {
        let p = Path::new(path);
        if let Some(name) = p.file_name() {
            if name.to_string_lossy().starts_with('.') {
                is_system = true;
            }
        }
        if metadata.is_dir() {
            if let Err(e) = fs::read_dir(path) {
                if e.kind() == std::io::ErrorKind::PermissionDenied {
                    is_restricted = true;
                }
            }
        }
    }

    (is_system, is_restricted)
}