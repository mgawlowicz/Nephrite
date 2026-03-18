import { listen } from "@tauri-apps/api/event";
import { useAppStore } from "../store/useAppStore";
import type { DiskInfo } from "./types";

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
    available_space: number | null;
    sequence_id: number;
    error?: string;
  }>("DirectoryChanged", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const panel = store.panels[payload.panel_id];
    if (panel === undefined) return;

    if (payload.error) {
        setPanel(payload.panel_id, { path: "", loading: false });
        return;
    }

    if (payload.sequence_id < panel.lastSequenceId) return;

    setPanel(payload.panel_id, {
      path: payload.path,
      lastSequenceId: payload.sequence_id,
      availableSpace: payload.available_space,
      loading: false
    });
  });

  await listen<{
    panel_id: string;
    path: string;
    available_space: number | null;
    sequence_id: number;
    is_last: boolean;
    error?: string;
  }>("DirectoryChunk", (event) => {
    const payload = event.payload;
    const store = useAppStore.getState();
    const panel = store.panels[payload.panel_id];
    if (panel === undefined) return;

    if (payload.error) {
        setPanel(payload.panel_id, { path: "", loading: false });
        return;
    }

    if (payload.sequence_id < panel.lastSequenceId) return;

    setPanel(payload.panel_id, {
      path: payload.path,
      lastSequenceId: payload.sequence_id,
      ...(payload.available_space !== null && { availableSpace: payload.available_space }),
      loading: !payload.is_last
    });
  });
}
