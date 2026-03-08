import { listen } from "@tauri-apps/api/event";
import { useAppStore } from "../store/useAppStore";
import type { DiskInfo, DirectoryEntry } from "./types";

export async function initEventListeners() {
  const setDisks = useAppStore.getState().setDisks;
  const setPanel = useAppStore.getState().setPanel;

  await listen<DiskInfo[]>("DiskListUpdated", (event) => {
    setDisks(event.payload);
  });

  await listen<{
    panel_id: "left" | "right";
    path: string;
    entries: DirectoryEntry[];
    available_space: number | null;
  }>("DirectoryChanged", (event) => {
    const payload = event.payload;

    setPanel(payload.panel_id, {
      path: payload.path,
      entries: payload.entries,
      availableSpace: payload.available_space,
      loading: false
    });
  });
}
