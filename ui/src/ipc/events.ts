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
  }>("DirectoryChanged", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const panel = store.panels[payload.panel_id];
    if (!panel) return;

    // Discard stale events from previous navigations or redirections
    if (payload.sequence_id < panel.lastSequenceId) return;
    
    // Safety check: if path changed significantly (e.g. redirected to Home) and sequence is old, ignore.
    // Also explicitly block updates for Home if the event contains a path.
    if (panel.path === "" && payload.path !== "") return;

    if (payload.sequence_id === panel.lastSequenceId && panel.path !== payload.path && panel.path !== "") {
        return;
    }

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
  }>("DirectoryChunk", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const panel = store.panels[payload.panel_id];
    if (!panel) return;

    // Reject stale chunks from previous navigations
    if (payload.sequence_id < panel.lastSequenceId) {
      return;
    }

    // Safety check: If panel was redirected to Home, ignore specific path chunks
    if (panel.path === "" && payload.path !== "") return;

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
