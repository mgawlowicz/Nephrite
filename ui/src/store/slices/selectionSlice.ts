
import { StateCreator } from "zustand";
import { AppState, SelectionSlice } from "../types";

export const createSelectionSlice: StateCreator<AppState, [], [], SelectionSlice> = (set) => ({
    multiSelectMode: false,

    setMultiSelectMode: (value) => set({ multiSelectMode: value }),

    selectSingle: (panelId, path) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const otherPanelKey = panelId === "left" ? "rightPanel" : "leftPanel";
            return {
                [panelKey]: {
                    ...state[panelKey],
                    selected: [path],
                },
                [otherPanelKey]: {
                    ...state[otherPanelKey],
                    selected: [],
                },
                multiSelectMode: false,
            };
        }),

    toggleSelect: (panelId, path) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const otherPanelKey = panelId === "left" ? "rightPanel" : "leftPanel";
            const selected = state[panelKey].selected.includes(path)
                ? state[panelKey].selected.filter((p) => p !== path)
                : [...state[panelKey].selected, path];
            return {
                [panelKey]: {
                    ...state[panelKey],
                    selected,
                },
                [otherPanelKey]: {
                    ...state[otherPanelKey],
                    selected: [],
                },
            };
        }),

    selectRange: (panelId, start, end, visiblePaths) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const otherPanelKey = panelId === "left" ? "rightPanel" : "leftPanel";

            const startIndex = visiblePaths.indexOf(start);
            const endIndex = visiblePaths.indexOf(end);
            if (startIndex === -1 || endIndex === -1) return state as any;

            const [from, to] =
                startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
            const range = visiblePaths.slice(from, to + 1);

            return {
                [panelKey]: {
                    ...state[panelKey],
                    selected: range,
                },
                [otherPanelKey]: {
                    ...state[otherPanelKey],
                    selected: [],
                },
            };
        }),

    selectAll: (panelId) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const otherPanelKey = panelId === "left" ? "rightPanel" : "leftPanel";
            const allPaths = state[panelKey].entries.map((e) => e.path);
            return {
                [panelKey]: {
                    ...state[panelKey],
                    selected: allPaths,
                },
                [otherPanelKey]: {
                    ...state[otherPanelKey],
                    selected: [],
                },
                multiSelectMode: true,
            };
        }),

    clearSelection: (panelId) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            return {
                [panelKey]: {
                    ...state[panelKey],
                    selected: [],
                },
                multiSelectMode: false,
            };
        }),
});
