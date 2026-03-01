import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { DirEntry, listDir, startWatchDir, stopWatchDir } from "../bridge/api";

type DirectoryState = {
  // Map: katalog -> (mapa wpisów: path -> DirEntry)
  entriesByDir: Record<string, Record<string, DirEntry>>;
  // refcount watcherów na katalog
  watchers: Record<string, number>;
  // lista dysków
  drives: { mount: string; removable: boolean }[];
};

type DirectoryActions = {
  ensureWatched: (dir: string) => Promise<void>;
  releaseWatch: (dir: string) => Promise<void>;
  hydrateDir: (dir: string) => Promise<void>;
  setDrives: (list: { mount: string; removable: boolean }[]) => void;
};

export type FsStore = DirectoryState & DirectoryActions;

export const useFsStore = create<FsStore>()(
  subscribeWithSelector((set, get) => ({
    entriesByDir: {},
    watchers: {},
    drives: [],

    ensureWatched: async (dir: string) => {
      const norm = normalizeDir(dir);
      const ref = get().watchers[norm] ?? 0;

      if (ref === 0) {
        await startWatchDir(norm);
      }
      set({ watchers: { ...get().watchers, [norm]: ref + 1 } });

      // Pierwsze wejście – pobierz stan
      if (!get().entriesByDir[norm]) {
        await get().hydrateDir(norm);
      }
    },

    releaseWatch: async (dir: string) => {
      const norm = normalizeDir(dir);
      const ref = get().watchers[norm] ?? 0;

      if (ref <= 1) {
        await stopWatchDir(norm);
        const { [norm]: _, ...rest } = get().watchers;
        set({ watchers: rest });
      } else {
        set({ watchers: { ...get().watchers, [norm]: ref - 1 } });
      }
    },

    hydrateDir: async (dir: string) => {
      const norm = normalizeDir(dir);
      const list = await listDir(norm);
      const map = indexByPath(list);
      set({ entriesByDir: { ...get().entriesByDir, [norm]: map } });
    },

    setDrives: (list) => set({ drives: [...list] }),
  }))
);

function normalizeDir(d: string) {
  return d.replace(/\\/g, "/");
}

function indexByPath(list: DirEntry[]): Record<string, DirEntry> {
  const out: Record<string, DirEntry> = {};
  for (const e of list) out[e.path] = e;
  return out;
}
