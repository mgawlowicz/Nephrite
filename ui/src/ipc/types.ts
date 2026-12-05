/**
 * Canonical type definitions for all Tauri IPC data structures.
 * These mirror the Rust backend types exactly.
 * Import from here — do NOT re-declare these types elsewhere.
 */

export interface DirectoryEntry {
    name: string;
    name_no_ext: string;
    ext: string;
    path: string;
    is_dir: boolean;
    size: number;
    formatted_size: string;
    modified: number;
    formatted_date: string;
    created: number;
    formatted_created: string;
    owner: string;
    permissions: string;
    is_system: boolean;
    restricted: boolean;
    offline?: boolean;
    has_subdirs: boolean;
}

export interface DiskInfo {
    name: string;
    mount_point: string;
    short_label: string;
    total_space: number;
    available_space: number;
    removable: boolean;
    file_system: string;
    is_read_only: boolean;
}

export interface ConnectionProfile {
    id: string;
    label: string;
    protocol: string;
    host: string;
    port: number;
    username?: string;
    password?: string;
    timestamp: number;
}

export interface ExtendedMetadata {
    created: number | null;
    accessed: number | null;
    is_readonly: boolean;
}

export interface FolderSizeResult {
    total_bytes: number;
    file_count: number;
    folder_count: number;
}

export interface CollectionScanPayload {
    id: string;
    bytes: string;
    files: number;
    folders: number;
}

export interface StorageCategoryResult {
    id: string;
    label: string;
    size: number;
    color: string;
}

export interface TopFileEntry {
    name: string;
    path: string;
    size: number;
}

export interface StorageScanResultWrapper {
    categories: StorageCategoryResult[];
    total_size: number;
    file_count: number;
    folder_count: number;
    last_scanned: number;
    top_files: TopFileEntry[];
}

export interface CollectionEntry {
    id: string;
    paths: string[];
    label: string;
    icon?: string;
    color?: string;
    is_dir: boolean;
    has_subdirs: boolean;
}

export interface AddCollectionItemInput {
    uri: string;
    cached_name?: string;
    is_dir?: boolean;
    cached_size?: number;
    cached_mtime?: number;
}

export interface CollectionItemRecord {
    id: string;
    collection_id: string;
    location_id: string;
    location_kind: string;
    location_label: string;
    relative_path: string;
    uri: string;
    cached_name: string;
    is_dir: boolean;
    cached_size: number;
    cached_mtime: number;
    content_hash: string | null;
}

export interface LocationRecord {
    id: string;
    kind: string;
    label: string;
    hardware_id: string | null;
    root_uri: string;
    last_seen_at: number;
}

