import { listen } from "@tauri-apps/api/event";
import { useAppStore } from "../store/useAppStore";
import type { DiskInfo, DirectoryEntry } from "./types";

let listenersInitialized = false;

export async function initEventListeners() {
  if (listenersInitialized) return;
  listenersInitialized = true;

  const setDisks = useAppStore.getState().setDisks;
  const setPanel = useAppStore.getState().setPanel;

  await listen<DiskInfo[]>("DiskListUpdated", (event) => {
    setDisks(event.payload);
  });

  await listen<{
    panel_id: string;
    path: string;
    entries: DirectoryEntry[];
    available_space: number | null;
    sequence_id: number;
    error?: string;
  }>("DirectoryChanged", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const panel = store.panels[payload.panel_id];
    if (!panel) return;

    if (payload.error) {
        setPanel(payload.panel_id, { path: "", entries: [], loading: false });
        return;
    }

    if (payload.sequence_id < panel.lastSequenceId) return;
    if (payload.sequence_id === panel.lastSequenceId && panel.path !== payload.path) return;

    setPanel(payload.panel_id, {
      path: payload.path,
      entries: payload.entries,
      lastSequenceId: payload.sequence_id,
      availableSpace: payload.available_space,
      loading: false
    });
  });

  await listen<{
    panel_id: string;
    path: string;
    chunk: DirectoryEntry[];
    available_space: number | null;
    sequence_id: number;
    is_first: boolean;
    is_last: boolean;
    error?: string;
  }>("DirectoryChunk", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const panel = store.panels[payload.panel_id];
    if (!panel) return;

    if (payload.error) {
        setPanel(payload.panel_id, { path: "", entries: [], loading: false });
        return;
    }

    if (payload.sequence_id < panel.lastSequenceId) return;

    // Use explicit is_first flag from backend to clear local list
    const isFirstChunk = payload.is_first;

    // If it's a newer sequence, clear the list regardless
    const isNewSequence = payload.sequence_id > panel.lastSequenceId;
    const shouldReset = isFirstChunk || isNewSequence;

    let newEntries = payload.chunk;
    if (!shouldReset && panel.path === payload.path) {
      newEntries = [...panel.entries, ...payload.chunk];
    }

    setPanel(payload.panel_id, {
      path: payload.path,
      entries: newEntries,
      lastSequenceId: payload.sequence_id,
      ...(payload.available_space !== null && { availableSpace: payload.available_space }),
      loading: !payload.is_last
    });
  });
}
