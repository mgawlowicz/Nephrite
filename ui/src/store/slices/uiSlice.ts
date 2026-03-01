
import { StateCreator } from "zustand";
import { AppState, UISlice } from "../types";

export const createUISlice: StateCreator<AppState, [], [], UISlice> = (set) => ({
    theme: "dark",
    isSidebarPinned: true,
    clipboardAvailable: false,
    clipboardSourceDir: "",

    setTheme: (theme) => set({ theme }),
    setSidebarPinned: (pinned) => set({ isSidebarPinned: pinned }),
    toggleSidebarPinned: () => set((state) => ({ isSidebarPinned: !state.isSidebarPinned })),
    setClipboardAvailable: (value) => set({ clipboardAvailable: value }),
    setClipboardSourceDir: (dir) => set({ clipboardSourceDir: dir }),
});
