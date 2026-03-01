use jwalk::{WalkDir, Parallelism};
use std::path::{Path, PathBuf};
use thread_priority::{set_current_thread_priority, ThreadPriority};
use std::time::Duration;
use std::sync::OnceLock;

static SCANNER_POOL: OnceLock<rayon::ThreadPool> = OnceLock::new();

#[derive(Debug, Clone, serde::Serialize)]
pub struct ScanResult {
    pub total_bytes: String, // String representation for safe JSON u128 transfer
    pub total_bytes_raw: u128,
    pub file_count: u64,
    pub folder_count: u64,
}

pub fn scan_directory<P: AsRef<Path>>(path: P) -> Result<ScanResult, String> {
    // 1. Initialize global thread pool if not already initialized
    let pool = SCANNER_POOL.get_or_init(|| {
        let cores = std::thread::available_parallelism()
            .map(|p| p.get())
            .unwrap_or(2);
            
        let threads = if cores == 1 {
            1 // Wymuszone minimum, bo sprzęt ma tylko 1 rdzeń
        } else if cores <= 4 {
            std::cmp::max(1, cores / 2) // Sprzęt 2-4 rdzeniowy dostaje maksymalnie PÓŁ możliwości
        } else {
            4 // Cap at 4 for high-end systems to avoid I/O bottlenecks and context switching overhead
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
                }).map(|_| ())
            })
            .build()
            .expect("Failed to build global scanner thread pool")
    });

    let path_buf = path.as_ref().to_path_buf();

    // 3. Run the scan inside the custom pool
    let (b_cnt, f_cnt, d_cnt) = pool.install(move || {
        let mut f = 0;
        let mut d = 0;
        let mut b: u128 = 0;

        for entry_res in WalkDir::new(path_buf)
            .skip_hidden(false)
            // Fix for 0 bytes: Using RayonDefaultPool inside another custom `pool.install` can cause silent deadlocks or skips.
            // Since we are already queuing entire directories on our custom ThreadPool,
            // we can just use Serial per-directory, or let jwalk manage its own internal pool without RayonDefaultPool
            .parallelism(Parallelism::Serial) 
        {
            if let Ok(entry) = entry_res {
                if entry.file_type().is_symlink() {
                    continue; // Skip symlinks
                }

                if entry.file_type().is_dir() {
                    d += 1;
                } else if entry.file_type().is_file() {
                    f += 1;
                    if let Ok(metadata) = entry.metadata() {
                        b += metadata.len() as u128;
                    }
                }
            }
        }
        (b, f, d)
    });

    Ok(ScanResult {
        total_bytes: b_cnt.to_string(),
        total_bytes_raw: b_cnt,
        file_count: f_cnt,
        folder_count: d_cnt,
    })
}
