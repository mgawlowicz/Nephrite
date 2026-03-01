import { invoke } from "@tauri-apps/api/core";

export type DirEntry = { path: string; isDir: boolean };

export async function listDir(path: string): Promise<DirEntry[]> {
  const result = await invoke<[string, boolean][]>('list_dir', { path });
  return result.map(([p, isDir]) => ({ path: p, isDir }));
}

export async function startWatchDir(path: string) {
  return invoke('start_watch_dir', { path });
}

export async function stopWatchDir(path: string) {
  return invoke('stop_watch_dir', { path });
}

export async function listDrives(): Promise<[string, boolean][]> {
  return invoke<[string, boolean][]>('list_drives');
}
