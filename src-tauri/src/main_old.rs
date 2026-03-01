// Zapobiega dodatkowej konsoli na Windows w release:
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use chrono::{DateTime, Local}; // chrono do formatu daty
use serde::Serialize;
use sysinfo::{System, SystemExt, DiskExt, DiskType};
use tauri::command;
use hostname;

use std::{collections::HashMap, sync::{Arc, Mutex}, time::Duration};
use notify::{RecommendedWatcher, RecursiveMode, Watcher, Event};
use tauri::{Manager, AppHandle, State};


fn main() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_dialog::init())
    .invoke_handler(tauri::generate_handler![pick_dir, list_dir, parent_dir, list_drives, get_computer_name, delete_files, rename_entry])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}

#[derive(serde::Serialize)]
pub struct DirEntryInfo {
    pub name: String,       // bez rozszerzenia
    pub ext: String,        // rozszerzenie pliku, "" dla folderów
    pub path: String,       
    pub is_dir: bool,
    pub size: Option<u64>,
    pub modified: Option<String>, // data modyfikacji
}

#[tauri::command]
async fn pick_dir(app: tauri::AppHandle) -> Result<Option<String>, String> {

  Ok(None)
}

#[tauri::command]
fn parent_dir(path: String) -> Option<String> {
  let p = std::path::Path::new(&path);

  match p.parent() {
    Some(parent) => parent.to_str().map(|s| s.to_string()),
    None => None,
  }
}

#[derive(serde::Serialize)]
struct DriveInfo {
    mount: String,
    label: String, // "Disk" lub "USB"
}

#[command]
fn list_drives() -> Vec<DriveInfo> {
    let mut sys = System::new_all();
    sys.refresh_disks_list();

    sys.disks().iter().map(|disk| {
        let mount = disk.mount_point().to_string_lossy().to_string();

        // Wszystko, co HDD/SSD → Disk, reszta → USB
        let label = match disk.type_() {
            DiskType::HDD | DiskType::SSD => "Disk",
            _ => "USB",
        };

        DriveInfo {
            mount,
            label: label.to_string(),
        }
    }).collect()
}

#[tauri::command]
fn get_computer_name() -> String {
    hostname::get().unwrap_or_default().to_string_lossy().to_string()
}

// #[tauri::command]
// fn delete_files(paths: Vec<String>) -> Result<(), String> {
//     let forbidden = [
//         "/", "/bin", "/usr", "/etc", "/home",
//         "C:\\Windows", "C:\\Program Files", "C:\\ProgramData",
//     ];

//     for path in paths {
//         let p = std::path::Path::new(&path);

//         if !p.exists() {
//             return Err(format!("File or folder does not exist: {}", path));
//         }

//         if forbidden.iter().any(|f| p.starts_with(f)) {
//             return Err(format!("Deleting system-critical file/folder not allowed: {}", path));
//         }

//         if p.is_dir() {
//             std::fs::remove_dir_all(p)
//                 .map_err(|e| format!("Delete folder error ({}): {}", path, e))?;
//         } else {
//             std::fs::remove_file(p)
//                 .map_err(|e| format!("Delete file error ({}): {}", path, e))?;
//         }
//     }

//     Ok(())
// }


#[tauri::command]
fn list_dir(path: String) -> Result<Vec<DirEntryInfo>, String> {
    let p = PathBuf::from(&path);
    let mut out = Vec::new();

    let read = fs::read_dir(&p).map_err(|e| format!("read_dir error: {e}"))?;
    for item in read {
        let entry = item.map_err(|e| format!("item error: {e}"))?;
        let meta = entry.metadata().map_err(|e| format!("metadata error: {e}"))?;

        let file_name_os = entry.file_name();
        let file_name = file_name_os.to_string_lossy();
        let is_dir = meta.is_dir();

        // Rozdziel nazwę i rozszerzenie
        let (name, ext) = if is_dir {
            (file_name.to_string(), "".to_string())
        } else {
            let path_buf = entry.path();
            match path_buf.file_stem() {
                Some(stem) => (
                    stem.to_string_lossy().to_string(),
                    path_buf
                        .extension()
                        .map(|e| e.to_string_lossy().to_string())
                        .unwrap_or_default(),
                ),
                None => (file_name.to_string(), "".to_string()),
            }
        };

        // Data modyfikacji
        let modified = meta.modified().ok().map(|time| {
            let dt: DateTime<Local> = DateTime::from(time);
            dt.format("%d-%m-%Y").to_string()
        });

        out.push(DirEntryInfo {
            name,
            ext,
            path: entry.path().to_string_lossy().to_string(),
            is_dir,
            size: if is_dir { None } else { Some(meta.len()) },
            modified,
        });
    }

    out.sort_by(|a, b| {
        match (a.is_dir, b.is_dir) {
            (true, false) => std::cmp::Ordering::Less,    // foldery przed plikami
            (false, true) => std::cmp::Ordering::Greater, // pliki po folderach
            _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()), // alfabetycznie w obrębie folderów/plików
        }
    });

    Ok(out)
}

// #[cfg_attr(mobile, tauri::mobile_entry_point)]
// pub fn run() {
//   tauri::Builder::default()
//     .plugin(tauri_plugin_shell::init())
//     .run(tauri::generate_context!())
//     .expect("error while running tauri application");
// }




#[derive(Serialize)]
struct OkItem {
  path: String,
}

#[derive(Serialize)]
struct ErrItem {
  path: String,
  error: String,
}

#[derive(Serialize)]
struct DeleteResult {
  ok: Vec<OkItem>,
  err: Vec<ErrItem>,
}

#[command]
fn delete_files(paths: Vec<String>) -> Result<DeleteResult, String> {
  // dedupe
  let mut unique: Vec<PathBuf> = {
    use std::collections::HashSet;
    let mut set = HashSet::new();
    let mut v = Vec::new();
    for p in paths {
      if set.insert(p.clone()) {
        v.push(PathBuf::from(p));
      }
    }
    v
  };

  // sort deepest first
  unique.sort_by(|a, b| depth(b).cmp(&depth(a)));

  let mut result = DeleteResult { ok: Vec::new(), err: Vec::new() };

  for raw in unique {
    // canonicalize to validate and normalize; if fails, still try removing to report the actual error.
    let canonical = match fs::canonicalize(&raw) {
      Ok(c) => c,
      Err(_e) => raw.clone(), // leave as-is; we'll attempt and report precise error
    };

    let display = canonical.to_string_lossy().to_string();

    // Hard safety: block obvious roots
    if is_windows_drive_root(&canonical) || is_posix_root(&canonical) || is_unc_share_root(&canonical) {
      result.err.push(ErrItem {
        path: display.clone(),
        error: "Deletion blocked: protected root path".into(),
      });
      continue;
    }

    // Optional: enforce app-specific scope (replace with your scope check)
    if !is_in_allowed_scope(&canonical) {
      result.err.push(ErrItem {
        path: display.clone(),
        error: "Deletion blocked: outside allowed scope".into(),
      });
      continue;
    }

    // lstat-like check: remove symlink itself (not its target)
    match fs::symlink_metadata(&canonical) {
      Ok(meta) => {
        let remove_res = if meta.file_type().is_symlink() {
          // remove the link itself
          fs::remove_file(&canonical)
        } else if meta.is_dir() {
          fs::remove_dir_all(&canonical)
        } else {
          fs::remove_file(&canonical)
        };

        match remove_res {
          Ok(_) => result.ok.push(OkItem { path: display }),
          Err(e) => result.err.push(ErrItem { path: display, error: e.to_string() }),
        }
      }
      Err(e) => {
        result.err.push(ErrItem {
          path: display,
          error: format!("Cannot read metadata: {}", e),
        });
      }
    }
  }

  Ok(result)
}

fn depth(p: &PathBuf) -> usize {
  p.components().count()
}

fn is_posix_root(p: &Path) -> bool {
  cfg!(unix) && p == Path::new("/")
}

fn is_windows_drive_root(p: &Path) -> bool {
  #[cfg(windows)]
  {
    // Detect "C:\" style roots
    if let Some(s) = p.to_str() {
      // canonical to Windows form
      let s = s.replace("/", "\\");
      return s.len() == 3 && s.chars().nth(1) == Some(':') && s.ends_with('\\');
    }
    false
  }
  #[cfg(not(windows))]
  {
    false
  }
}

fn is_unc_share_root(p: &Path) -> bool {
  #[cfg(windows)]
  {
    if let Some(s) = p.to_str() {
      let s = s.replace("/", "\\");
      // \\server\share or \\server\share\
      // must have exactly two components after the double slash
      if s.starts_with(r"\\") {
        let without = &s[2..];
        let comps: Vec<&str> = without.split('\\').filter(|c| !c.is_empty()).collect();
        return comps.len() == 2; // server + share
      }
    }
    false
  }
  #[cfg(not(windows))]
  {
    false
  }
}

// TODO: implement your actual scope check (e.g., match against configured roots)
fn is_in_allowed_scope(p: &Path) -> bool {
  // Minimal example: allow everything (NOT recommended for production).
  // Replace with a check against your app’s configured directories.
  // For example, compare prefixes with known safe roots.
  let _s = p.to_string_lossy();
  true
}


#[derive(Serialize)]
struct RenameResult {
  oldPath: String,
  newPath: String,
}

#[command]
fn rename_entry(oldPath: String, newName: String) -> Result<RenameResult, String> {
  if newName.trim().is_empty() {
    return Err("Name cannot be empty.".into());
  }
  // Basic name validation
  if !is_valid_name(&newName) {
    return Err("Name contains invalid characters or is reserved.".into());
  }

  // Canonicalize old path
  let old = PathBuf::from(&oldPath);
  let canonical = fs::canonicalize(&old).map_err(|e| format!("Cannot access: {}", e))?;

  // Block protected roots
  if is_windows_drive_root(&canonical) || is_posix_root(&canonical) || is_unc_share_root(&canonical) {
    return Err("Renaming protected roots is not allowed.".into());
  }

  // Optional scope check
  if !is_in_allowed_scope(&canonical) {
    return Err("Path is outside the allowed scope.".into());
  }

  // Build destination path in the same parent
  let parent = canonical.parent().ok_or("Cannot determine parent directory.")?;
  let dest = parent.join(newName.trim());

  // If dest exists and is not the same (case-insensitive equal on Windows?), block
  if dest.exists() {
    // On Windows, if it is case-only rename, use two-step rename
    #[cfg(windows)]
    {
      let same_case_insensitive =
        canonical.to_string_lossy().to_lowercase() == dest.to_string_lossy().to_lowercase();
      if same_case_insensitive {
        // Windows two-step rename: old -> temp, temp -> dest
        let temp = parent.join(format!(".tmp_rename_{:?}", std::time::SystemTime::now()));
        fs::rename(&canonical, &temp)
          .map_err(|e| format!("Intermediate rename failed: {}", e))?;
        fs::rename(&temp, &dest)
          .map_err(|e| format!("Final rename failed: {}", e))?;
        return Ok(RenameResult {
          oldPath: canonical.to_string_lossy().to_string(),
          newPath: dest.to_string_lossy().to_string(),
        });
      }
    }
    // Not a case-only rename → conflict
    return Err("Destination already exists.".into());
  }

  // lstat-like behavior: rename symlink entry itself
  // std::fs::rename handles files, dirs, and symlinks consistently
  fs::rename(&canonical, &dest).map_err(|e| format!("Rename failed: {}", e))?;

  Ok(RenameResult {
    oldPath: canonical.to_string_lossy().to_string(),
    newPath: dest.to_string_lossy().to_string(),
  })
}

fn is_valid_name(name: &str) -> bool {
  let trimmed = name.trim();
  if trimmed.is_empty() || trimmed == "." || trimmed == ".." {
    return false;
  }

  // Disallow slash for POSIX and backslash for Windows
  if trimmed.contains('/') || trimmed.contains('\\') {
    return false;
  }

  // Windows reserved characters and names
  let invalid_chars = ['<', '>', ':', '"', '/', '\\', '|', '?', '*'];
  if trimmed.chars().any(|c| invalid_chars.contains(&c)) {
    return false;
  }
  // Windows: cannot end with space or dot
  if trimmed.ends_with(' ') || trimmed.ends_with('.') {
    return false;
  }
  // Windows reserved names
  let upper = trimmed.to_uppercase();
  let reserved = [
    "CON","PRN","AUX","NUL",
    "COM1","COM2","COM3","COM4","COM5","COM6","COM7","COM8","COM9",
    "LPT1","LPT2","LPT3","LPT4","LPT5","LPT6","LPT7","LPT8","LPT9",
  ];
  if reserved.contains(&upper.as_str()) {
    return false;
  }

  // Length
  if trimmed.len() > 255 {
    return false;
  }

  true
}



