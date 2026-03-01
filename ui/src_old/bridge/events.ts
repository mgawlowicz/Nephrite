import { listen, UnlistenFn } from "@tauri-apps/api/event";

export type FsChangePayload = {
  dir: string;        // katalog obserwowany (z main.rs)
  kind: string;       // "create" | "modify" | "remove" | "rename" | ...
  paths: string[];    // pełne ścieżki dotknięte eventem
};

export type DrivesChangedPayload = [string, boolean][]; // (mount, removable)

export async function onFsChanged(
  handler: (p: FsChangePayload) => void
): Promise<UnlistenFn> {
  return listen<FsChangePayload>("fs:changed", (e) => handler(e.payload));
}

export async function onDrivesChanged(
  handler: (d: DrivesChangedPayload) => void
): Promise<UnlistenFn> {
  return listen<DrivesChangedPayload>("drives:changed", (e) => handler(e.payload));
}
``
