import { StateCreator } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { AppState, RecentSlice, DirectoryEntry } from "../types";

export const createRecentSlice: StateCreator<AppState, [], [], RecentSlice> = (set) => ({
    recentItems: [],

    loadRecentItems: async () => {
        try {
            const result = await invoke<DirectoryEntry[]>("get_recent_activity");
            set({ recentItems: result });
        } catch (e) {
            console.error("Failed to load recent items", e);
        }
    },

    logRecentActivity: async (path, is_dir) => {
        try {
            await invoke("log_recent_activity", { path, isDir: is_dir });
            const result = await invoke<DirectoryEntry[]>("get_recent_activity");
            set({ recentItems: result });
        } catch (e) {
            console.error("Failed to log recent activity", e);
        }
    },
});
