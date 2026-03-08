import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { useAppStore } from "../store/useAppStore";
import { DirectoryEntry } from "../store/types";

export const setPanelPath = async (
  panelId: "left" | "right",
  path: string,
  sortKey?: string,
  sortDir?: string,
  sortGrouped?: boolean
) => {
  const state = useAppStore.getState();
  const panel = panelId === "left" ? state.leftPanel : state.rightPanel;

  const finalSortKey = sortKey ?? panel.sortKey;
  const finalSortDir = sortDir ?? panel.sortDir;
  const finalSortGrouped = sortGrouped ?? (panel.sortGrouped ?? true);

  state.setPanel(panelId, { loading: true });
  state.logRecentActivity?.(path, true);

  return await invoke('set_panel_path', {
    panelId,
    path,
    sortKey: finalSortKey,
    sortDir: finalSortDir,
    sortGrouped: finalSortGrouped
  });
};

export const openDirectory = async (
  panelId: "left" | "right",
  path: string,
  sortKey?: string,
  sortDir?: string,
  sortGrouped?: boolean
) => {
  const state = useAppStore.getState();
  const panel = panelId === "left" ? state.leftPanel : state.rightPanel;

  const finalSortKey = sortKey ?? panel.sortKey;
  const finalSortDir = sortDir ?? panel.sortDir;
  const finalSortGrouped = sortGrouped ?? (panel.sortGrouped ?? true);

  state.logRecentActivity?.(path, true);

  return await invoke('open_directory', {
    panelId,
    path,
    sortKey: finalSortKey,
    sortDir: finalSortDir,
    sortGrouped: finalSortGrouped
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
  useAppStore.getState().logRecentActivity?.(path, false);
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

export async function getExtendedMetadata(path: string): Promise<ExtendedMetadata> {
  return invoke("get_extended_metadata", { path });
}

export async function calculateFolderSize(path: string): Promise<FolderSizeResult> {
  return invoke("calculate_folder_size", { path });
}

export async function calculateFileHash(path: string, algo: string): Promise<string> {
  return invoke("calculate_file_hash", { path, algo });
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

export interface CollectionScanPayload {
  id: string;
  bytes: string;
  files: number;
  folders: number;
}

export async function scanCollection(id: string, paths: string[]): Promise<void> {
  return invoke("scan_collection", { id, paths });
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
  last_scanned: number;
  top_files: TopFileEntry[];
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
