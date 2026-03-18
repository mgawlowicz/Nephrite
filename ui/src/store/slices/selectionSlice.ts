import { StateCreator } from "zustand";
import { AppState, SelectionSlice } from "../types";

export const createSelectionSlice: StateCreator<AppState, [], [], SelectionSlice> = (set) => ({
    multiSelectMode: false,

    setMultiSelectMode: (value) => { set({ multiSelectMode: value }); },

    selectSingle: (panelId, path) =>
        { set((state) => {
            const panels = { ...state.panels };
            const otherIds = Object.keys(panels).filter(id => id !== panelId);

            panels[panelId] = { ...panels[panelId], selected: [path] };

            otherIds.forEach(id => {
                panels[id] = { ...panels[id], selected: [] };
            });

            return {
                panels,
                multiSelectMode: false,
            };
        }); },

    toggleSelect: (panelId, path) =>
        { set((state) => {
            const panels = { ...state.panels };
            const otherIds = Object.keys(panels).filter(id => id !== panelId);
            const panel = panels[panelId];

            const selected = panel.selected.includes(path)
                ? panel.selected.filter((p) => p !== path)
                : [...panel.selected, path];
            panels[panelId] = { ...panel, selected };

            otherIds.forEach(id => {
                panels[id] = { ...panels[id], selected: [] };
            });

            return { panels };
        }); },

    selectRange: (panelId, start, end, visiblePaths) =>
        { set((state) => {
            const panels = { ...state.panels };
            const otherIds = Object.keys(panels).filter(id => id !== panelId);
            const panel = panels[panelId];

            if (!panel) return {};

            const startIndex = visiblePaths.indexOf(start);
            const endIndex = visiblePaths.indexOf(end);
            if (startIndex === -1 || endIndex === -1) return {};

            const [from, to] =
                startIndex < endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
            const range = visiblePaths.slice(from, to + 1);

            panels[panelId] = { ...panel, selected: range };

            otherIds.forEach(id => {
                panels[id] = { ...panels[id], selected: [] };
            });

            return { panels };
        }); },

    selectAll: (panelId, allPaths) =>
        { set((state) => {
            const panels = { ...state.panels };
            const otherIds = Object.keys(panels).filter(id => id !== panelId);
            const panel = panels[panelId];

            panels[panelId] = { ...panel, selected: allPaths };

            otherIds.forEach(id => {
                panels[id] = { ...panels[id], selected: [] };
            });

            return {
                panels,
                multiSelectMode: true,
            };
        }); },

    clearSelection: (panelId) =>
        { set((state) => {
            const panels = { ...state.panels };
            panels[panelId] = { ...panels[panelId], selected: [] };
            return {
                panels,
                multiSelectMode: false,
            };
        }); },
});
