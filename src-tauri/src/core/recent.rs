use lazy_static::lazy_static;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct RecentEntry {
    pub path: String,
    pub last_accessed: u64,
    pub access_count: u32,
    pub is_dir: bool,
}

lazy_static! {
    static ref RECENT_STATE: Mutex<Vec<RecentEntry>> = Mutex::new(Vec::new());
}

fn get_recent_file_path() -> PathBuf {
    let mut path = dirs::data_local_dir().unwrap_or_else(|| PathBuf::from("."));
    path.push("flux-commander");
    fs::create_dir_all(&path).ok();
    path.push("recent.json");
    path
}

pub fn load_state() {
    let path = get_recent_file_path();
    if let Ok(data) = fs::read_to_string(&path) {
        if let Ok(entries) = serde_json::from_str::<Vec<RecentEntry>>(&data) {
            if let Ok(mut state) = RECENT_STATE.lock() {
                *state = entries;
            }
        }
    }
}

pub fn save_state() {
    let path = get_recent_file_path();
    if let Ok(state) = RECENT_STATE.lock() {
        if let Ok(data) = serde_json::to_string(&*state) {
            let _ = fs::write(&path, data);
        }
    }
}

pub fn log_access(path: &str, is_dir: bool) {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs();
    if let Ok(mut state) = RECENT_STATE.lock() {
        if let Some(entry) = state.iter_mut().find(|e| e.path == path) {
            entry.access_count += 1;
            entry.last_accessed = now;
        } else {
            state.push(RecentEntry {
                path: path.to_string(),
                last_accessed: now,
                access_count: 1,
                is_dir,
            });
        }

        // Optional: trim state if it's too large to prevent unbounded growth
        if state.len() > 100 {
            // keep top 50 by access count, to not lose important history but trim tail
            state.sort_by(|a, b| {
                b.access_count
                    .cmp(&a.access_count)
                    .then_with(|| b.last_accessed.cmp(&a.last_accessed))
            });
            state.truncate(50);
        }
    }
    // We should run save asynchronously or just block since it's a small file. Let's just block.
    // However, it's safer to not hold the lock during save.
    save_state();
}

pub fn get_top_items() -> Vec<RecentEntry> {
    let mut items = if let Ok(state) = RECENT_STATE.lock() {
        state.clone()
    } else {
        Vec::new()
    };

    // Filter out paths that no longer exist
    items.retain(|e| PathBuf::from(&e.path).exists());

    items.sort_by(|a, b| {
        b.access_count
            .cmp(&a.access_count)
            .then_with(|| b.last_accessed.cmp(&a.last_accessed))
    });

    items.into_iter().take(10).collect()
}
