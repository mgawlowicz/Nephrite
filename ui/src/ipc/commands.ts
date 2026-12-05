import { safeInvoke } from "./safeInvoke";
import { open } from "@tauri-apps/plugin-dialog";
import {
  AddCollectionItemInput,
  CollectionEntry,
  CollectionItemRecord,
  ConnectionProfile,
  DirectoryEntry,
  ExtendedMetadata,
  FolderSizeResult,
  LocationRecord,
  StorageScanResultWrapper
} from "./types";

// Re-export types for backward compatibility
export type { ConnectionProfile, CollectionScanPayload } from "./types";

/**
 * Navigate a panel to a path. Pure IPC wrapper — no store side-effects.
 * Caller is responsible for setting loading state.
 */
export const setPanelPath = async (
  panelId: string,
  path: string,
  sortKey?: string,
  sortDir?: string,
  sortGrouped?: boolean
) => {
  return await safeInvoke('set_panel_path', {
    panelId,
    path,
    sortKey: sortKey ?? "type",
    sortDir: sortDir ?? "asc",
    sortGrouped: sortGrouped ?? true
  });
};

export async function unwatchPanel(panelId: string): Promise<void> {
  return safeInvoke("unwatch_panel", { panelId }, { silent: true });
}

export async function listDirectory(path: string, sortKey?: string, sortDir?: string, sortGrouped?: boolean): Promise<DirectoryEntry[]> {
  return safeInvoke<DirectoryEntry[]>("list_directory", {
    path,
    sortKey: sortKey ?? "name",
    sortDir: sortDir ?? "asc",
    sortGrouped: sortGrouped ?? true
  });
}

export async function deleteFile(path: string) {
  return safeInvoke("delete_file", { path });
}

export async function setClipboard(paths: string[], mode: "copy" | "cut") {
  return safeInvoke("set_clipboard", { paths, mode });
}

export async function pasteClipboard(dest: string) {
  return safeInvoke("paste_clipboard", { dest });
}

export async function getThumbnail(path: string, size: number): Promise<string> {
  return safeInvoke("get_thumbnail", { path, size });
}

export const handleRevealInExplorer = async (path: string) => {
  await safeInvoke("reveal_in_explorer", { path });
};

export const handleOpenFileDefault = async (path: string) => {
  await safeInvoke("open_file", { path });
};

export const handleOpenWithDialog = async (path: string) => {
  await safeInvoke("open_with_dialog", { path });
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
  return safeInvoke("get_extended_metadata", { path });
}

export async function calculateFolderSize(path: string): Promise<FolderSizeResult> {
  return safeInvoke("calculate_folder_size", { path });
}

export async function calculateFileHash(path: string, algo: string): Promise<string> {
  return safeInvoke("calculate_file_hash", { path, algo });
}

export async function getConnections(): Promise<ConnectionProfile[]> {
  return safeInvoke("get_connections");
}

export async function saveConnection(profile: ConnectionProfile): Promise<void> {
  return safeInvoke("save_connection", { profile });
}

export async function removeConnection(id: string): Promise<void> {
  return safeInvoke("remove_connection", { id });
}

export async function testFtpConnection(host: string, port: number, username?: string, password?: string): Promise<string> {
  return safeInvoke("test_ftp_connection", { host, port, username: username ?? null, password: password ?? null });
}

export async function scanCollection(id: string, paths: string[]): Promise<void> {
  return safeInvoke("scan_collection", { id, paths });
}

export async function scanDriveCategories(mountPoint: string, forceRefresh = false): Promise<StorageScanResultWrapper> {
  return safeInvoke("scan_drive_categories", { mountPoint, forceRefresh });
}

export async function createFolder(path: string): Promise<string> {
  return safeInvoke("create_folder", { path });
}

export async function createFile(path: string): Promise<string> {
  return safeInvoke("create_file", { path });
}

export async function openTerminal(path: string): Promise<void> {
  return safeInvoke("open_terminal", { path });
}

export async function getRecentActivity(): Promise<DirectoryEntry[]> {
  return safeInvoke<DirectoryEntry[]>("get_recent_activity");
}

export async function logRecentActivity(path: string, isDir: boolean): Promise<void> {
  return safeInvoke("log_recent_activity", { path, isDir });
}

export async function cancelOperation(operationId: string): Promise<boolean> {
  return safeInvoke("cancel_operation", { operationId }, { silent: true });
}

export async function addCollectionItems(collectionId: string, items: AddCollectionItemInput[]): Promise<CollectionEntry[]> {
  return safeInvoke("add_collection_items", { collectionId, items });
}

export async function removeCollectionItem(collectionId: string, uri: string): Promise<CollectionEntry[]> {
  return safeInvoke("remove_collection_item", { collectionId, uri });
}

export async function getCollectionItems(collectionId: string): Promise<CollectionItemRecord[]> {
  return safeInvoke("get_collection_items", { collectionId });
}

export async function listLocations(): Promise<LocationRecord[]> {
  return safeInvoke("list_locations");
}

