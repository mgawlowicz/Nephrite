use std::fs;
use std::path::PathBuf;
use std::sync::OnceLock;
use tauri::Manager;

const APP_IDENTIFIER_FALLBACK: &str = "com.office.fluxcommander";

static CONFIG_DIR: OnceLock<PathBuf> = OnceLock::new();
static DATA_DIR: OnceLock<PathBuf> = OnceLock::new();

/// Initialize unified application config and data directories from Tauri's app paths.
pub fn init(app: &tauri::App) {
    if let Ok(dir) = app.path().app_config_dir() {
        let _ = fs::create_dir_all(&dir);
        let _ = CONFIG_DIR.set(dir);
    }

    if let Ok(dir) = app.path().app_data_dir() {
        let _ = fs::create_dir_all(&dir);
        let _ = DATA_DIR.set(dir);
    }
}

/// Returns the unified application configuration directory.
pub fn config_dir() -> Result<PathBuf, String> {
    if let Some(dir) = CONFIG_DIR.get() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        return Ok(dir.clone());
    }

    let mut fallback = dirs::config_dir().ok_or("Could not find config directory")?;
    fallback.push(APP_IDENTIFIER_FALLBACK);
    fs::create_dir_all(&fallback).map_err(|e| e.to_string())?;
    Ok(fallback)
}

/// Returns the unified application local data directory.
pub fn data_dir() -> Result<PathBuf, String> {
    if let Some(dir) = DATA_DIR.get() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        return Ok(dir.clone());
    }

    let mut fallback = dirs::data_local_dir().ok_or("Could not find local data directory")?;
    fallback.push(APP_IDENTIFIER_FALLBACK);
    fs::create_dir_all(&fallback).map_err(|e| e.to_string())?;
    Ok(fallback)
}
