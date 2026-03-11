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

  await listen<{
    panel_id: "left" | "right";
    path: string;
    chunk: DirectoryEntry[];
    available_space: number | null;
    is_last: boolean;
  }>("DirectoryChunk", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const isLeft = payload.panel_id === "left";
    const panel = isLeft ? store.leftPanel : store.rightPanel;

    // Check if it's the first chunk by looking for available_space, or if path completely changed.
    const isFirstChunk = payload.available_space !== null || panel.path !== payload.path;

    let newEntries = payload.chunk;
    if (!isFirstChunk && panel.path === payload.path) {
      newEntries = [...panel.entries, ...payload.chunk];
    }

    setPanel(payload.panel_id, {
      path: payload.path,
      entries: newEntries,
      ...(payload.available_space !== null && { availableSpace: payload.available_space }),
      loading: !payload.is_last
    });
  });
}
