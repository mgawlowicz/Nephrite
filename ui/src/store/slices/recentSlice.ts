import { StateCreator } from "zustand";
import { AppState, RecentSlice } from "../types";
import { getRecentActivity, logRecentActivity as logRecentIpc } from "../../ipc/commands";

export const createRecentSlice: StateCreator<AppState, [], [], RecentSlice> = (set) => ({
    recentItems: [],

    loadRecentItems: async () => {
        try {
            const result = await getRecentActivity();
            set({ recentItems: result });
        } catch {
            // Non-critical — silently ignore recent items load failure
        }
    },

    logRecentActivity: async (path, is_dir) => {
        try {
            await logRecentIpc(path, is_dir);
            const result = await getRecentActivity();
            set({ recentItems: result });
        } catch {
            // Non-critical — silently ignore recent activity log failure
        }
    },
});
