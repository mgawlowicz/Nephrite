
import { listen } from "@tauri-apps/api/event";
import { useAppStore } from "../store/useAppStore";

// Typy zgodne z Rust
interface DiskInfo {
  name: string;
  mount_point: string;
  short_label: string;
  total_space: number;
  available_space: number;
  removable: boolean;
  file_system: string;
  is_read_only: boolean;
}

interface DirectoryEntry {
  name: string;
  name_no_ext: string;
  ext: string;
  path: string;
  is_dir: boolean;
  size: number;
  modified: number;
  restricted: boolean;
}

export async function initEventListeners() {
  const setDisks = useAppStore.getState().setDisks;
  const setPanel = useAppStore.getState().setPanel;

  // ✅ Subskrypcja zdarzeń z debugowaniem
  await listen("DiskListUpdated", (event) => {
    setDisks(event.payload as any);
  });

  await listen("DirectoryChanged", (event) => {
    const payload = event.payload as {
      panel_id: "left" | "right";
      path: string;
      entries: any[];
      available_space: number | null;
    };

    setPanel(payload.panel_id, {
      path: payload.path,
      entries: payload.entries,
      availableSpace: payload.available_space,
      loading: false
    });

  });
}
