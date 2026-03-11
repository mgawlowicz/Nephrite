use std::fs;

/// Sprawdza atrybuty ścieżki (czy jest to folder systemowy i czy nie rzuca błędu dostępu)
/// Zwraca krotkę: (is_system, is_restricted)
pub fn check_folder_security(_path: &str, metadata: &fs::Metadata) -> (bool, bool) {
    let mut is_system = false;
    let is_restricted = false;

    // Pobranie atrybutów OS
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        let attrs = metadata.file_attributes();
        // FILE_ATTRIBUTE_SYSTEM = 4
        if (attrs & 4) != 0 {
            is_system = true;
        }

        // Zamiast kosztownego fs::read_dir, polegamy na metadanych i obsłudze błędów
        // przy faktycznej próbie wejścia w innych częściach kodu.
        // Ewentualnie można tu sprawdzić flagę FILE_ATTRIBUTE_HIDDEN (2)
        if (attrs & 2) != 0 {
            // is_system = true; // Można traktować ukryte jako systemowe w widoku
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
