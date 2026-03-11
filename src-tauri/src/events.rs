use crate::models::{DirectoryChangedPayload, DirectoryChunkPayload, DiskInfo};
use tauri::AppHandle;
use tauri::Emitter;

/// Emituje zdarzenie z aktualną listą dysków do frontendu
pub fn emit_disk_list(app: &AppHandle, disks: Vec<DiskInfo>) {
    if let Err(err) = app.emit("DiskListUpdated", disks) {
        eprintln!("[event_bus] Failed to emit DiskListUpdated: {}", err);
    }
}

/// Emituje zdarzenie z aktualną zawartością katalogu dla danego panelu
pub fn emit_directory_changed(app: &AppHandle, payload: DirectoryChangedPayload) {
    if let Err(err) = app.emit("DirectoryChanged", payload) {
        eprintln!("[event_bus] Failed to emit DirectoryChanged: {}", err);
    }
}

/// Emituje pojedynczy kawałek (chunk) katalogu, aby odciążyć IPC.
pub fn emit_directory_chunk(app: &AppHandle, payload: DirectoryChunkPayload) {
    if let Err(err) = app.emit("DirectoryChunk", payload) {
        eprintln!("[event_bus] Failed to emit DirectoryChunk: {}", err);
    }
}
