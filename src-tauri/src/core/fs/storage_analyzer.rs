use std::collections::HashMap;
use std::path::Path;
use serde::Serialize;
use jwalk::WalkDir;

/// Category IDs matching the frontend
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum CategoryId {
    Images,
    Video,
    Audio,
    Documents,
    Archives,
    Apps,
    Code,
    System,
    Others,
}

#[derive(Debug, Clone, Serialize)]
pub struct StorageCategory {
    pub id: CategoryId,
    pub label: String,
    pub size: u64,
    pub color: String,
}

/// Map a file extension (lowercase, without dot) to a category
fn classify_extension(ext: &str) -> CategoryId {
    match ext {
        // Images
        "jpg" | "jpeg" | "png" | "gif" | "bmp" | "svg" | "webp" | "ico"
        | "tiff" | "tif" | "heic" | "heif" | "avif" | "raw" | "cr2"
        | "nef" | "arw" | "dng" | "psd" | "ai" | "eps" => CategoryId::Images,

        // Video
        "mp4" | "mkv" | "avi" | "mov" | "wmv" | "flv" | "webm" | "m4v"
        | "mpg" | "mpeg" | "3gp" | "vob" | "ogv" | "mts" => CategoryId::Video,

        // Audio
        "mp3" | "wav" | "flac" | "aac" | "ogg" | "wma" | "m4a" | "opus"
        | "aiff" | "alac" | "mid" | "midi" => CategoryId::Audio,

        // Documents
        "pdf" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "odt"
        | "ods" | "odp" | "rtf" | "txt" | "csv" | "epub" | "mobi"
        | "djvu" | "pages" | "numbers" | "key" => CategoryId::Documents,

        // Archives
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "zst"
        | "cab" | "iso" | "dmg" | "img" => CategoryId::Archives,

        // Apps / Executables
        "exe" | "msi" | "app" | "deb" | "rpm" | "apk" | "appx"
        | "msix" | "snap" | "flatpak" | "appimage" => CategoryId::Apps,

        // Code
        "rs" | "js" | "jsx" | "ts" | "tsx" | "py" | "java" | "c" | "cpp"
        | "h" | "hpp" | "cs" | "go" | "rb" | "php" | "swift" | "kt"
        | "scala" | "lua" | "r" | "m" | "sh" | "bat" | "ps1" | "sql"
        | "html" | "css" | "scss" | "sass" | "less" | "json" | "xml"
        | "yaml" | "yml" | "toml" | "ini" | "cfg" | "conf" | "md"
        | "markdown" | "vue" | "svelte" | "wasm" => CategoryId::Code,

        // System
        "dll" | "sys" | "drv" | "ocx" | "cpl" | "scr" | "inf" | "reg"
        | "dat" | "log" | "tmp" | "bak" | "swp" | "lock" | "pid"
        | "so" | "dylib" | "ko" | "plist" | "etl" | "evt" | "evtx" => CategoryId::System,

        // Everything else
        _ => CategoryId::Others,
    }
}

/// Default display properties for each category
fn category_meta(id: CategoryId) -> (&'static str, &'static str) {
    match id {
        CategoryId::Images    => ("Images",    "#E06C9F"),
        CategoryId::Video     => ("Video",     "#D46CE0"),
        CategoryId::Audio     => ("Audio",     "#6C8BE0"),
        CategoryId::Documents => ("Documents", "#6CCFE0"),
        CategoryId::Archives  => ("Archives",  "#E0C86C"),
        CategoryId::Apps      => ("Apps",      "#E08A6C"),
        CategoryId::Code      => ("Code",      "#A3D957"),
        CategoryId::System    => ("System",    "#7B8794"),
        CategoryId::Others    => ("Others",    "#4A4A4A"),
    }
}

/// Walk a drive's root path and accumulate file sizes per category.
/// Uses jwalk for parallelised I/O on Windows NTFS / ReFS.
pub fn analyze_storage(root: &str) -> Result<Vec<StorageCategory>, String> {
    let root_path = Path::new(root);
    if !root_path.exists() {
        return Err(format!("Path does not exist: {}", root));
    }

    let mut totals: HashMap<CategoryId, u64> = HashMap::new();

    // Initialise all buckets so we always return all 9 categories
    for id in &[
        CategoryId::Images, CategoryId::Video, CategoryId::Audio,
        CategoryId::Documents, CategoryId::Archives, CategoryId::Apps,
        CategoryId::Code, CategoryId::System, CategoryId::Others,
    ] {
        totals.insert(*id, 0);
    }

    // jwalk parallelises readdir + stat across threads automatically
    for entry in WalkDir::new(root_path)
        .skip_hidden(false)
        .follow_links(false)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        // Only count files, not directories
        if entry.file_type().is_file() {
            let size = entry.metadata().map(|m| m.len()).unwrap_or(0);
            let ext = entry
                .path()
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();

            let cat = classify_extension(&ext);
            *totals.entry(cat).or_insert(0) += size;
        }
    }

    // Build the result in a stable order
    let order = [
        CategoryId::Images, CategoryId::Video, CategoryId::Audio,
        CategoryId::Documents, CategoryId::Archives, CategoryId::Apps,
        CategoryId::Code, CategoryId::System, CategoryId::Others,
    ];

    let result = order
        .iter()
        .map(|id| {
            let (label, color) = category_meta(*id);
            StorageCategory {
                id: *id,
                label: label.to_string(),
                size: *totals.get(id).unwrap_or(&0),
                color: color.to_string(),
            }
        })
        .collect();

    Ok(result)
}
