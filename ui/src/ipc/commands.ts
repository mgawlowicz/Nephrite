import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import {
  DirectoryEntry,
  ConnectionProfile,
  ExtendedMetadata,
  FolderSizeResult,
  CollectionScanPayload,
  StorageScanResultWrapper
} from "./types";

// Re-export types for backward compatibility
export type { ConnectionProfile, CollectionScanPayload } from "./types";

/**
 * Navigate a panel to a path. Pure IPC wrapper — no store side-effects.
 * Caller is responsible for setting loading state.
 */
export const setPanelPath = async (
  panelId: "left" | "right",
  path: string,
  sortKey?: string,
  sortDir?: string,
  sortGrouped?: boolean
) => {
  return await invoke('set_panel_path', {
    panelId,
    path,
    sortKey: sortKey ?? "type",
    sortDir: sortDir ?? "asc",
    sortGrouped: sortGrouped ?? true
  });
};

export async function listDirectory(path: string, sortKey?: string, sortDir?: string, sortGrouped?: boolean): Promise<DirectoryEntry[]> {
  return invoke<DirectoryEntry[]>("list_directory", {
    path,
    sortKey: sortKey ?? "name",
    sortDir: sortDir ?? "asc",
    sortGrouped: sortGrouped ?? true
  });
}

export async function deleteFile(path: string) {
  return invoke("delete_file", { path });
}

export async function setClipboard(paths: string[], mode: "copy" | "cut") {
  return invoke("set_clipboard", { paths, mode });
}

export async function pasteClipboard(dest: string) {
  return invoke("paste_clipboard", { dest });
}

export async function getThumbnail(path: string, size: number): Promise<string> {
  return invoke("get_thumbnail", { path, size });
}

export const handleRevealInExplorer = async (path: string) => {
  await invoke("reveal_in_explorer", { path });
};

export const handleOpenFileDefault = async (path: string) => {
  await invoke("open_file", { path });
};

export const handleOpenWithDialog = async (path: string) => {
  await invoke("open_with_dialog", { path });
};

export async function pickDirectory(): Promise<string | null> {
  const result = await open({
    directory: true,
    multiple: false,
  });

  if (typeof result === "string") {
    return result;
  }

  return null;
}

export async function getExtendedMetadata(path: string): Promise<ExtendedMetadata> {
  return invoke("get_extended_metadata", { path });
}

export async function calculateFolderSize(path: string): Promise<FolderSizeResult> {
  return invoke("calculate_folder_size", { path });
}

export async function calculateFileHash(path: string, algo: string): Promise<string> {
  return invoke("calculate_file_hash", { path, algo });
}

export async function getConnections(): Promise<ConnectionProfile[]> {
  return invoke("get_connections");
}

export async function saveConnection(profile: ConnectionProfile): Promise<void> {
  return invoke("save_connection", { profile });
}

export async function removeConnection(id: string): Promise<void> {
  return invoke("remove_connection", { id });
}

export async function testFtpConnection(host: string, port: number, username?: string, password?: string): Promise<string> {
  return invoke("test_ftp_connection", { host, port, username: username || null, password: password || null });
}

export async function scanCollection(id: string, paths: string[]): Promise<void> {
  return invoke("scan_collection", { id, paths });
}

export async function scanDriveCategories(mountPoint: string, forceRefresh: boolean = false): Promise<StorageScanResultWrapper> {
  return invoke("scan_drive_categories", { mountPoint, forceRefresh });
}

export async function createFolder(path: string): Promise<void> {
  return invoke("create_folder", { path });
}

export async function createFile(path: string): Promise<void> {
  return invoke("create_file", { path });
}

export async function openTerminal(path: string): Promise<void> {
  return invoke("open_terminal", { path });
}

export async function getRecentActivity(): Promise<DirectoryEntry[]> {
  return invoke<DirectoryEntry[]>("get_recent_activity");
}

export async function logRecentActivity(path: string, isDir: boolean): Promise<void> {
  return invoke("log_recent_activity", { path, isDir });
}

export async function cancelOperation(operationId: string): Promise<boolean> {
  return invoke("cancel_operation", { operation_id: operationId });
}

