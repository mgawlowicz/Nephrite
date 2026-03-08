
import { StateCreator } from "zustand";
import { AppState, SelectionSlice, getPanelKey, getOtherPanelKey } from "../types";

export const createSelectionSlice: StateCreator<AppState, [], [], SelectionSlice> = (set) => ({
    multiSelectMode: false,

    setMultiSelectMode: (value) => set({ multiSelectMode: value }),

    selectSingle: (panelId, path) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const otherKey = getOtherPanelKey(panelId);
            return {
                [key]: { ...state[key], selected: [path] },
                [otherKey]: { ...state[otherKey], selected: [] },
                multiSelectMode: false,
            };
        }),

    toggleSelect: (panelId, path) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const otherKey = getOtherPanelKey(panelId);
            const selected = state[key].selected.includes(path)
                ? state[key].selected.filter((p) => p !== path)
                : [...state[key].selected, path];
            return {
                [key]: { ...state[key], selected },
                [otherKey]: { ...state[otherKey], selected: [] },
            };
        }),

    selectRange: (panelId, start, end, visiblePaths) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const otherKey = getOtherPanelKey(panelId);

            const startIndex = visiblePaths.indexOf(start);
            const endIndex = visiblePaths.indexOf(end);
            if (startIndex === -1 || endIndex === -1) return {};

            const [from, to] =
                startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
            const range = visiblePaths.slice(from, to + 1);

            return {
                [key]: { ...state[key], selected: range },
                [otherKey]: { ...state[otherKey], selected: [] },
            };
        }),

    selectAll: (panelId) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const otherKey = getOtherPanelKey(panelId);
            const allPaths = state[key].entries.map((e) => e.path);
            return {
                [key]: { ...state[key], selected: allPaths },
                [otherKey]: { ...state[otherKey], selected: [] },
                multiSelectMode: true,
            };
        }),

    clearSelection: (panelId) =>
        set((state) => {
            const key = getPanelKey(panelId);
            return {
                [key]: { ...state[key], selected: [] },
                multiSelectMode: false,
            };
        }),
});
