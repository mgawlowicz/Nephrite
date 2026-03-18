
import { StateCreator } from "zustand";
import { AppState, UISlice } from "../types";

export const createUISlice: StateCreator<AppState, [], [], UISlice> = (set) => ({
    theme: "dark",
    isSidebarPinned: true,
    clipboardAvailable: false,
    clipboardSourceDir: "",
    detailsModal: null,
    quickLookEntry: null,
    contextMenu: null,

    showContextMenu: (x, y, items, context) => { set({ contextMenu: { x, y, items, context } }); },
    hideContextMenu: () => { set({ contextMenu: null }); },

    setTheme: (theme: "light" | "dark") => { set({ theme }); },
    setSidebarPinned: (pinned: boolean) => { set({ isSidebarPinned: pinned }); },
    toggleSidebarPinned: () => { set((state) => ({ isSidebarPinned: !state.isSidebarPinned })); },
    setClipboardAvailable: (value: boolean) => { set({ clipboardAvailable: value }); },
    setClipboardSourceDir: (dir: string | null) => { set({ clipboardSourceDir: dir }); },
    setDetailsModal: (entry) => { set({ detailsModal: entry }); },
    setQuickLookEntry: (entry) => { set({ quickLookEntry: entry }); },
});
