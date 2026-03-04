
import { StateCreator } from "zustand";
import { AppState, TabSlice, Tab } from "../types";

export const createTabSlice: StateCreator<AppState, [], [], TabSlice> = (set) => ({
    addTab: (panelId, path) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            const newPath = path ?? "";

            // 1. Jeśli panel jest całkiem pusty (zamknięty prawy panel) - dodajemy pierwszą kartę
            if (panel.tabs.length === 0) {
                const newTab: Tab = {
                    id: Math.random().toString(),
                    path: newPath,
                    entries: [],
                    selected: []
                };
                return {
                    [panelKey]: {
                        ...panel,
                        tabs: [newTab],
                        activeTabIndex: 0,
                        path: newPath,
                        entries: [],
                        selected: []
                    }
                };
            }

            // 2. Jeśli mamy tylko JEDNĄ kartę, jest ona pusta (Home) ORAZ otwieramy konkretny folder
            // To zamiast dodawać nową kartę, nawigujemy w tej aktualnej (jak w Chrome/Edge)
            if (panel.tabs.length === 1 && panel.tabs[0].path === "" && path && path !== "") {
                const updatedTab: Tab = {
                    ...panel.tabs[0],
                    path: path,
                    entries: [],
                    selected: []
                };
                return {
                    [panelKey]: {
                        ...panel,
                        tabs: [updatedTab],
                        activeTabIndex: 0,
                        path: path,
                        entries: [],
                        selected: []
                    }
                };
            }

            // 3. W każdym innym przypadku dodajemy NOWĄ kartę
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
                    entries: [],
                    selected: []
                }
            };
        }),

    closeTab: (panelId, index) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];

            // Jeśli to ostatnia karta w LEWYM panelu - zostawiamy jedną pustą kartę (zawsze musi być jeden panel)
            if (panel.tabs.length <= 1 && panelId === "left") {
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

            // Jeśli to ostatnia karta w PRAWYM panelu - czyścimy go do zera (spowoduje to zamknięcie w MainView)
            if (panel.tabs.length <= 1 && panelId === "right") {
                return {
                    [panelKey]: {
                        ...panel,
                        path: "",
                        entries: [],
                        selected: [],
                        tabs: [],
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
