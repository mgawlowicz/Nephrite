import { StateCreator } from "zustand";
import { AppState, TabSlice, Tab } from "../types";

export const createTabSlice: StateCreator<AppState, [], [], TabSlice> = (set) => ({
    addTab: (panelId, path, isTransient) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;

            const newPath = path ?? "";

            if (panel.tabs.length === 0) {
                const newTab: Tab = {
                    id: Math.random().toString(),
                    path: newPath,
                    entries: [],
                    selected: [],
                    viewMode: "list",
                    isTransient
                };
                return {
                    panels: {
                        ...state.panels,
                        [panelId]: {
                            ...panel,
                            tabs: [newTab],
                            activeTabIndex: 0,
                            path: newPath,
                            entries: [],
                            selected: []
                        }
                    }
                };
            }

            if (panel.tabs.length === 1 && panel.tabs[0].path === "" && path && path !== "") {
                const updatedTab: Tab = {
                    ...panel.tabs[0],
                    path: path,
                    entries: [],
                    selected: [],
                    isTransient
                };
                return {
                    panels: {
                        ...state.panels,
                        [panelId]: {
                            ...panel,
                            tabs: [updatedTab],
                            activeTabIndex: 0,
                            path: path,
                            entries: [],
                            selected: []
                        }
                    }
                };
            }

            // Check if we already have a transient tab
            const activeTab = panel.tabs[panel.activeTabIndex];
            if (activeTab?.isTransient && isTransient) {
                // Replace the active transient tab
                const updatedTabs = [...panel.tabs];
                updatedTabs[panel.activeTabIndex] = {
                    ...activeTab,
                    path: newPath,
                    entries: [],
                    selected: [],
                    isTransient
                };
                return {
                    panels: {
                        ...state.panels,
                        [panelId]: {
                            ...panel,
                            tabs: updatedTabs,
                            path: newPath,
                            entries: [],
                            selected: []
                        }
                    }
                };
            }

            const newTab: Tab = {
                id: Math.random().toString(),
                path: newPath,
                entries: [],
                selected: [],
                viewMode: "list",
                isTransient
            };
            const newTabs = [...panel.tabs, newTab];
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        tabs: newTabs,
                        activeTabIndex: newTabs.length - 1,
                        path: newTab.path,
                        entries: [],
                        selected: []
                    }
                }
            };
        }),

    closeTab: (panelId, index) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;

            const isLastPanel = Object.keys(state.panels).length <= 1;

            if (panel.tabs.length <= 1 && isLastPanel) {
                return {
                    panels: {
                        ...state.panels,
                        [panelId]: {
                            ...panel,
                            path: "",
                            entries: [],
                            selected: [],
                            tabs: [{ id: Math.random().toString(), path: "", entries: [], selected: [], viewMode: "list" }],
                            activeTabIndex: 0
                        }
                    }
                };
            }

            if (panel.tabs.length <= 1 && !isLastPanel) {
                const newLayout = state.layout.filter((id: string) => id !== panelId);

                const newPanels = { ...state.panels };
                delete newPanels[panelId];

                let newActive = state.activePanel;
                if (newActive === panelId) {
                    newActive = newLayout[newLayout.length - 1];
                }

                return {
                    layout: newLayout,
                    panels: newPanels,
                    activePanel: newActive
                };
            }

            const newTabs = panel.tabs.filter((_: Tab, i: number) => i !== index);
            let newActiveIdx = panel.activeTabIndex;
            if (newActiveIdx >= newTabs.length) newActiveIdx = newTabs.length - 1;

            const activeTab = newTabs[newActiveIdx];
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        tabs: newTabs,
                        activeTabIndex: newActiveIdx,
                        path: activeTab.path,
                        entries: activeTab.entries,
                        selected: activeTab.selected
                    }
                }
            };
        }),

    switchTab: (panelId, index) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            if (index < 0 || index >= panel.tabs.length) return state;

            const activeTab = panel.tabs[index];
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        activeTabIndex: index,
                        path: activeTab.path,
                        entries: activeTab.entries,
                        selected: activeTab.selected
                    }
                }
            };
        }),

    moveTab: (panelId, fromIndex, toIndex) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;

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
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        tabs: newTabs,
                        activeTabIndex: newActiveIdx
                    }
                }
            };
        }),
});
