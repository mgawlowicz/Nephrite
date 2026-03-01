import { onDrivesChanged, onFsChanged } from "./events";
import { useFsStore } from "../store/fsStore";

// Debounce per katalog, żeby nie refetchować 50x przy masowych operacjach
const pendingTimers = new Map<string, number>();
const DEBOUNCE_MS = 150;

export async function initEventBridge() {
  // FS events
  await onFsChanged((payload) => {
    const dir = payload.dir;

    // Zbicie wielu zdarzeń w jedno odświeżenie katalogu
    const prev = pendingTimers.get(dir);
    if (prev) {
      clearTimeout(prev);
    }
    const t = window.setTimeout(() => {
      pendingTimers.delete(dir);
      useFsStore.getState().hydrateDir(dir);
    }, DEBOUNCE_MS);
    pendingTimers.set(dir, t);
  });

  // Drives events
  await onDrivesChanged((raw) => {
    useFsStore
      .getState()
      .setDrives(raw.map(([mount, removable]) => ({ mount, removable })));
  });
}
