#![deny(unsafe_code)]

mod commands;
mod core;
pub mod error;
pub mod events;
mod models;

use commands::collections::{
    add_collection, add_collection_items, get_collection_items, list_locations, load_collections,
    remove_collection, remove_collection_item, save_collections, scan_collection,
};
use commands::fs::clipboard::{paste_clipboard, set_clipboard};
use commands::fs::directory::{list_directory, open_directory, set_panel_path, unwatch_panel};
use commands::fs::file_ops::{
    calculate_file_hash, calculate_folder_size, cancel_operation, create_file, create_folder,
    delete_file, get_extended_metadata, get_parent_path, open_terminal, rename_file,
};
use commands::fs::recent::{get_recent_activity, log_recent_activity};
use commands::fs::storage::scan_drive_categories;
use commands::fs::preview::{fs_read_preview, fs_get_image_preview};
use commands::net::connections::{
    get_connections, remove_connection, save_connection, test_ftp_connection,
};
use commands::ui::system_shell::{open_file, open_with_dialog, reveal_in_explorer};
use commands::ui::thumbnails::get_thumbnail;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init()) // ⬅️ TO JEST WAŻNE
        .plugin(tauri_plugin_os::init())
        // Rejestracja komend dostępnych dla frontendu
        .invoke_handler(tauri::generate_handler![
            open_directory,
            set_panel_path,
            unwatch_panel,
            list_directory,
            create_folder,
            create_file,
            rename_file,
            delete_file,
            set_clipboard,
            paste_clipboard,
            get_thumbnail,
            reveal_in_explorer,
            open_file,
            open_with_dialog,
            get_parent_path,
            load_collections,
            scan_collection,
            save_collections,
            add_collection,
            remove_collection,
            add_collection_items,
            remove_collection_item,
            get_collection_items,
            list_locations,
            get_extended_metadata,
            calculate_folder_size,
            calculate_file_hash,
            get_connections,
            save_connection,
            remove_connection,
            test_ftp_connection,
            scan_drive_categories,
            log_recent_activity,
            get_recent_activity,
            open_terminal,
            cancel_operation,
            fs_read_preview,
            fs_get_image_preview
        ])
        // Inicjalizacja globalnego stanu aplikacji
        .setup(|app| {
            core::setup::init(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
