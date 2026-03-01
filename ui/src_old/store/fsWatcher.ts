import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';

export interface FsChangePayload {
  dir: string;
  kind: string;
  paths: string[];
}

// Start watching directory
export async function startWatchDir(path: string, onChange: (payload: FsChangePayload) => void): Promise<UnlistenFn> {
  await invoke('start_watch_dir', { path });

  const unlisten = await listen<FsChangePayload>('fs:changed', event => {
    if (event.payload.dir === path) {
      onChange(event.payload); // informuje frontend o zmianach
    }
  });

  return unlisten;
}

// Stop watching directory
export async function stopWatchDir(path: string) {
  await invoke('stop_watch_dir', { path });
}
