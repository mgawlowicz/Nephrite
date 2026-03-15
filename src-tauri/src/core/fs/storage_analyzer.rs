use jwalk::{Parallelism, WalkDir};
use serde::Serialize;
use std::collections::HashMap;
use std::path::Path;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, OnceLock, RwLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use thread_priority::{set_current_thread_priority, ThreadPriority};

/// Global scanner thread pool for parallel directory I/O optimized for CPU cores
static STORAGE_SCANNER_POOL: OnceLock<rayon::ThreadPool> = OnceLock::new();

/// Cached scan results: Mount point -> (Instant of scan, UNIX timestamp ms, Categories, Top5Files, TotalSize, FileCount, FolderCount)
type ScanCacheType = HashMap<String, (Instant, u64, Vec<StorageCategory>, Vec<TopFileEntry>, u64, u64, u64)>;
static SCAN_CACHE: OnceLock<RwLock<ScanCacheType>> = OnceLock::new();
const CACHE_TTL: Duration = Duration::from_secs(300); // 5 minutes cache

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

#[derive(Debug, Clone, Serialize)]
pub struct TopFileEntry {
    pub name: String,
    pub path: String,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct StorageScanResult {
    pub categories: Vec<StorageCategory>,
    pub total_size: u64,
    pub file_count: u64,
    pub folder_count: u64,
    pub last_scanned: u64, // UNIX timestamp in milliseconds
    pub top_files: Vec<TopFileEntry>,
}


/// Zero-allocation extension classifier using byte slice matching
fn classify_extension(ext_bytes: &[u8]) -> CategoryId {
    // Perform ASCII lowercasing on the fly in the match arm or
    // simply match case-insensitively. Since most extensions are short,
    // we can do a quick check.
    match ext_bytes {
        // Images
        b"jpg" | b"jpeg" | b"png" | b"gif" | b"bmp" | b"svg" | b"webp" | b"ico" | b"tiff"
        | b"tif" | b"heic" | b"heif" | b"avif" | b"raw" | b"cr2" | b"nef" | b"arw" | b"dng"
        | b"psd" | b"ai" | b"eps" => CategoryId::Images,

        // Video
        b"mp4" | b"mkv" | b"avi" | b"mov" | b"wmv" | b"flv" | b"webm" | b"m4v" | b"mpg"
        | b"mpeg" | b"3gp" | b"vob" | b"ogv" | b"mts" => CategoryId::Video,

        // Audio
        b"mp3" | b"wav" | b"flac" | b"aac" | b"ogg" | b"wma" | b"m4a" | b"opus" | b"aiff"
        | b"alac" | b"mid" | b"midi" => CategoryId::Audio,

        // Documents
        b"pdf" | b"doc" | b"docx" | b"xls" | b"xlsx" | b"ppt" | b"pptx" | b"odt" | b"ods"
        | b"odp" | b"rtf" | b"txt" | b"csv" | b"epub" | b"mobi" | b"djvu" | b"pages"
        | b"numbers" | b"key" => CategoryId::Documents,

        // Archives
        b"zip" | b"rar" | b"7z" | b"tar" | b"gz" | b"bz2" | b"xz" | b"zst" | b"cab" | b"iso"
        | b"dmg" | b"img" => CategoryId::Archives,

        // Apps / Executables
        b"exe" | b"msi" | b"app" | b"deb" | b"rpm" | b"apk" | b"appx" | b"msix" | b"snap"
        | b"flatpak" | b"appimage" => CategoryId::Apps,

        // Code
        b"rs" | b"js" | b"jsx" | b"ts" | b"tsx" | b"py" | b"java" | b"c" | b"cpp" | b"h"
        | b"hpp" | b"cs" | b"go" | b"rb" | b"php" | b"swift" | b"kt" | b"scala" | b"lua" | b"r"
        | b"m" | b"sh" | b"bat" | b"ps1" | b"sql" | b"html" | b"css" | b"scss" | b"sass"
        | b"less" | b"json" | b"xml" | b"yaml" | b"yml" | b"toml" | b"ini" | b"cfg" | b"conf"
        | b"md" | b"markdown" | b"vue" | b"svelte" | b"wasm" => CategoryId::Code,

        // System
        b"dll" | b"sys" | b"drv" | b"ocx" | b"cpl" | b"scr" | b"inf" | b"reg" | b"dat" | b"log"
        | b"tmp" | b"bak" | b"swp" | b"lock" | b"pid" | b"so" | b"dylib" | b"ko" | b"plist"
        | b"etl" | b"evt" | b"evtx" => CategoryId::System,

        // Everything else
        _ => CategoryId::Others,
    }
}

/// Helper to convert OsStr to an ASCII lowercase byte slice dynamically
/// (Zero allocation. Operates on a small stack buffer since file extensions are short).
fn classify_osstr(os_str: &std::ffi::OsStr) -> CategoryId {
    let bytes = os_str.as_encoded_bytes();
    if bytes.len() > 16 {
        return CategoryId::Others; // Unlikely to be a known category if extension > 16 chars
    }

    let mut lower: [u8; 16] = [0; 16];
    let len = bytes.len();

    for i in 0..len {
        lower[i] = bytes[i].to_ascii_lowercase();
    }

    classify_extension(&lower[..len])
}

/// Default display properties for each category
fn category_meta(id: CategoryId) -> (&'static str, &'static str) {
    match id {
        CategoryId::Images => ("Images", "#E06C9F"),
        CategoryId::Video => ("Video", "#D46CE0"),
        CategoryId::Audio => ("Audio", "#6C8BE0"),
        CategoryId::Documents => ("Documents", "#6CCFE0"),
        CategoryId::Archives => ("Archives", "#E0C86C"),
        CategoryId::Apps => ("Apps", "#E08A6C"),
        CategoryId::Code => ("Code", "#A3D957"),
        CategoryId::System => ("System", "#7B8794"),
        CategoryId::Others => ("Others", "#4A4A4A"),
    }
}

/// Walk a drive's root path and accumulate file sizes per category.
/// Optimized using a controlled global thread pool, zero-allocation matching, and a memory cache.
pub fn analyze_storage(
    root: &str,
    force_refresh: bool,
    cancel_flag: Arc<AtomicBool>,
) -> Result<StorageScanResult, String> {
    let root_path = Path::new(root);
    if !root_path.exists() {
        return Err(format!("Path does not exist: {}", root));
    }

    // 1. Check the cache
    let cache = SCAN_CACHE.get_or_init(|| RwLock::new(HashMap::new()));
    if !force_refresh {
        if let Ok(read_guard) = cache.read() {
            if let Some((saved_at, timestamp_ms, categories, top_files, total_size, file_count, folder_count)) = read_guard.get(root) {
                if saved_at.elapsed() < CACHE_TTL {
                    return Ok(StorageScanResult {
                        categories: categories.clone(),
                        total_size: *total_size,
                        file_count: *file_count,
                        folder_count: *folder_count,
                        last_scanned: *timestamp_ms,
                        top_files: top_files.clone(),
                    });
                }
            }
        }
    }

    // 1. Initialize global thread pool if not already initialized
    let pool = STORAGE_SCANNER_POOL.get_or_init(|| {
        let cores = std::thread::available_parallelism()
            .map(|p| p.get())
            .unwrap_or(2);

        let threads = if cores == 1 {
            1
        } else if cores <= 4 {
            std::cmp::max(1, cores / 2)
        } else {
            4 // Cap at 4 for high-end systems to avoid I/O bottlenecks
        };

        rayon::ThreadPoolBuilder::new()
            .num_threads(threads)
            .spawn_handler(|thread| {
                let mut b = std::thread::Builder::new();
                if let Some(name) = thread.name() {
                    b = b.name(name.to_owned());
                }
                if let Some(size) = thread.stack_size() {
                    b = b.stack_size(size);
                }
                b.spawn(move || {
                    // Drop thread priority to prevent UI lag and system hogging
                    let _ = set_current_thread_priority(ThreadPriority::Min);
                    thread.run()
                })
                .map(|_| ())
            })
            .build()
            .expect("Failed to build storage scanner thread pool")
    });

    let path_buf = root_path.to_path_buf();

    // 2. Run the scan inside the custom pool
    let scan_cancel_flag = cancel_flag.clone();
    let (totals, top_files, file_count, folder_count) = pool.install(move || {
        let mut t: HashMap<CategoryId, u64> = HashMap::with_capacity(9);
        let mut top_files: Vec<TopFileEntry> = Vec::with_capacity(6);
        let mut f_count = 0u64;
        let mut d_count = 0u64;

        // Ensure all categories exist with 0 bytes if empty
        let all_categories = [
            CategoryId::Images,
            CategoryId::Video,
            CategoryId::Audio,
            CategoryId::Documents,
            CategoryId::Archives,
            CategoryId::Apps,
            CategoryId::Code,
            CategoryId::System,
            CategoryId::Others,
        ];
        for id in &all_categories {
            t.insert(*id, 0);
        }

        for entry_res in WalkDir::new(path_buf)
            .skip_hidden(false)
            .follow_links(false)
            // Use Serial parallelism in jwalk to prevent nested thread-pool explosion.
            // Our custom outer pool manages the background constraint safely.
            .parallelism(Parallelism::Serial)
            .into_iter()
            .filter_map(|e| e.ok())
        {
            if scan_cancel_flag.load(Ordering::Relaxed) {
                return (HashMap::new(), Vec::new(), 0, 0);
            }
            if entry_res.file_type().is_file() {
                let size = entry_res.metadata().map(|m| m.len()).unwrap_or(0);

                // Track top 5 files Space Hogs
                if top_files.len() < 6 || size > top_files.last().map(|f| f.size).unwrap_or(0) {
                    let name = entry_res.file_name().to_string_lossy().into_owned();
                    let path = entry_res.path().to_string_lossy().into_owned();
                    top_files.push(TopFileEntry { name, path, size });
                    top_files.sort_by(|a, b| b.size.cmp(&a.size));
                    if top_files.len() > 6 {
                        top_files.pop();
                    }
                }

                // Zero-allocation path checking
                let cat = if let Some(ext) = Path::new(&entry_res.file_name()).extension() {
                    classify_osstr(ext)
                } else {
                    CategoryId::Others
                };

                *t.entry(cat).or_insert(0) += size;
                f_count += 1;
            } else {
                d_count += 1;
            }
        }

        (t, top_files, f_count, d_count)
    });
    
    if cancel_flag.load(Ordering::Relaxed) {
        return Err("Operation cancelled".to_string());
    }
    
    let total_size: u64 = totals.values().sum();

    // 3. Build the result in a stable order
    let order = [
        CategoryId::Images,
        CategoryId::Video,
        CategoryId::Audio,
        CategoryId::Documents,
        CategoryId::Archives,
        CategoryId::Apps,
        CategoryId::Code,
        CategoryId::System,
        CategoryId::Others,
    ];

    let categories: Vec<StorageCategory> = order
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

    // 4. Save to cache
    let now_unix_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or(Duration::from_secs(0))
        .as_millis() as u64;

    if let Ok(mut write_guard) = cache.write() {
        write_guard.insert(
            root.to_string(),
            (
                Instant::now(),
                now_unix_ms,
                categories.clone(),
                top_files.clone(),
                total_size,
                file_count,
                folder_count,
            ),
        );
    }

    Ok(StorageScanResult {
        categories,
        total_size,
        file_count,
        folder_count,
        last_scanned: now_unix_ms,
        top_files,
    })
}
