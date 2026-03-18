
import { StateCreator } from "zustand";
import { AppState, DashboardSlice } from "../types";

export const createDashboardSlice: StateCreator<AppState, [], [], DashboardSlice> = (set) => ({
    widgetOrder: ["collections", "drives", "devices", "cloud", "smart", "recent"],
    collapsedWidgets: {},
    collectionStats: {},
    scanningCollectionIds: [],

    setWidgetOrder: (newOrder) => { set({
        widgetOrder: newOrder
    }); },

    toggleWidgetCollapsed: (id) => { set((state) => ({
        collapsedWidgets: {
            ...state.collapsedWidgets,
            [id]: !state.collapsedWidgets[id],
        }
    })); },

    updateCollectionStats: (id, stats) => { set((state) => ({
        collectionStats: {
            ...state.collectionStats,
            [id]: stats
        }
    })); },

    setCollectionScanning: (id, isScanning) => { set((state) => {
        const next = new Set(state.scanningCollectionIds);
        if (isScanning) next.add(id);
        else next.delete(id);
        return { scanningCollectionIds: Array.from(next) };
    }); },
});
