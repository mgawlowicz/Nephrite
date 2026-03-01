
import { StateCreator } from "zustand";
import { AppState, TabSlice, Tab } from "../types";

export const createTabSlice: StateCreator<AppState, [], [], TabSlice> = (set) => ({
    addTab: (panelId, path) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            const newPath = path ?? panel.path;

            // Jeśli mamy tylko jedną kartę i jest ona pusta, zastępujemy ją nową ścieżką
            if (panel.tabs.length === 1 && panel.tabs[0].path === "") {
                const updatedTab: Tab = {
                    ...panel.tabs[0],
                    path: newPath,
                    entries: [],
                    selected: []
                };
                return {
                    [panelKey]: {
                        ...panel,
                        tabs: [updatedTab],
                        activeTabIndex: 0,
                        path: newPath,
                    }
                };
            }

            const newTab: Tab = {
                id: Math.random().toString(),
                path: newPath,
                entries: [],
                selected: []
            };
            const newTabs = [...panel.tabs, newTab];
            return {
                [panelKey]: {
                    ...panel,
                    tabs: newTabs,
                    activeTabIndex: newTabs.length - 1,
                    path: newTab.path,
                    entries: newTab.entries,
                    selected: newTab.selected
                }
            };
        }),

    closeTab: (panelId, index) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];

            // Jeśli to ostatnia karta, "zamykamy" panel ustawiając ścieżkę na pustą
            if (panel.tabs.length <= 1) {
                return {
                    [panelKey]: {
                        ...panel,
                        path: "",
                        entries: [],
                        selected: [],
                        tabs: [{ id: Math.random().toString(), path: "", entries: [], selected: [] }],
                        activeTabIndex: 0
                    }
                };
            }

            const newTabs = panel.tabs.filter((_, i) => i !== index);
            let newActiveIdx = panel.activeTabIndex;
            if (newActiveIdx >= newTabs.length) newActiveIdx = newTabs.length - 1;

            const activeTab = newTabs[newActiveIdx];
            return {
                [panelKey]: {
                    ...panel,
                    tabs: newTabs,
                    activeTabIndex: newActiveIdx,
                    path: activeTab.path,
                    entries: activeTab.entries,
                    selected: activeTab.selected
                }
            };
        }),

    switchTab: (panelId, index) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            if (index < 0 || index >= panel.tabs.length) return state as any;

            const activeTab = panel.tabs[index];
            return {
                [panelKey]: {
                    ...panel,
                    activeTabIndex: index,
                    path: activeTab.path,
                    entries: activeTab.entries,
                    selected: activeTab.selected
                }
            };
        }),

    moveTab: (panelId, fromIndex, toIndex) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            const newTabs = [...panel.tabs];

            const [movedTab] = newTabs.splice(fromIndex, 1);
            newTabs.splice(toIndex, 0, movedTab);

            let newActiveIdx = panel.activeTabIndex;
            if (fromIndex === panel.activeTabIndex) {
                newActiveIdx = toIndex;
            } else {
                if (fromIndex < panel.activeTabIndex && toIndex >= panel.activeTabIndex) {
                    newActiveIdx--;
                } else if (fromIndex > panel.activeTabIndex && toIndex <= panel.activeTabIndex) {
                    newActiveIdx++;
                }
            }

            return {
                [panelKey]: {
                    ...panel,
                    tabs: newTabs,
                    activeTabIndex: newActiveIdx
                }
            };
        }),
});
