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
    moveTabToPanel: (srcPanelId, destPanelId, srcIndex, destIndex) =>
        set((state) => {
            const srcPanel = state.panels[srcPanelId];
            const destPanel = state.panels[destPanelId];
            if (!srcPanel || !destPanel) return state;

            const newSrcTabs = [...srcPanel.tabs];
            const [movedTab] = newSrcTabs.splice(srcIndex, 1);

            // If source panel is now empty, we might need to handle it.
            // But usually we prevent closing the last tab unless we close the panel.
            // If it's not the last panel, we close it.
            const isLastPanel = Object.keys(state.panels).length <= 1;

            if (newSrcTabs.length === 0 && !isLastPanel) {
                // Remove source panel
                const newLayout = state.layout.filter((id: string) => id !== srcPanelId);
                const newPanels = { ...state.panels };
                delete newPanels[srcPanelId];

                // Add to destination
                const newDestTabs = [...destPanel.tabs];
                newDestTabs.splice(destIndex, 0, movedTab);

                let newDestActiveIdx = destPanel.activeTabIndex;
                if (destIndex <= destPanel.activeTabIndex) {
                    newDestActiveIdx++;
                }
                // Actually, let's make the moved tab active in the destination
                newDestActiveIdx = destIndex;
                const activeTab = newDestTabs[newDestActiveIdx];

                return {
                    layout: newLayout,
                    panels: {
                        ...newPanels,
                        [destPanelId]: {
                            ...destPanel,
                            tabs: newDestTabs,
                            activeTabIndex: newDestActiveIdx,
                            path: activeTab.path,
                            entries: activeTab.entries,
                            selected: activeTab.selected
                        }
                    },
                    activePanel: destPanelId
                };
            }

            // If it's the last panel and it would be empty, we shouldn't allow it or handle it like closeTab
            if (newSrcTabs.length === 0 && isLastPanel) {
                // Just put it back or handle as empty (home)
                // For now, let's assume UI prevents this or we just re-initialize it
                newSrcTabs.push({ id: Math.random().toString(), path: "", entries: [], selected: [], viewMode: "list" });
            }

            // Normal move between panels
            const newDestTabs = [...destPanel.tabs];
            newDestTabs.splice(destIndex, 0, movedTab);

            // Update source panel active index
            let newSrcActiveIdx = srcPanel.activeTabIndex;
            if (newSrcActiveIdx >= newSrcTabs.length) newSrcActiveIdx = newSrcTabs.length - 1;
            const srcActiveTab = newSrcTabs[newSrcActiveIdx];

            // Update destination panel active index
            let newDestActiveIdx = destPanel.activeTabIndex;
            if (destIndex <= destPanel.activeTabIndex) {
                newDestActiveIdx++;
            }
            // Make moved tab active
            newDestActiveIdx = destIndex;
            const destActiveTab = newDestTabs[newDestActiveIdx];

            return {
                panels: {
                    ...state.panels,
                    [srcPanelId]: {
                        ...srcPanel,
                        tabs: newSrcTabs,
                        activeTabIndex: newSrcActiveIdx,
                        path: srcActiveTab.path,
                        entries: srcActiveTab.entries,
                        selected: srcActiveTab.selected
                    },
                    [destPanelId]: {
                        ...destPanel,
                        tabs: newDestTabs,
                        activeTabIndex: newDestActiveIdx,
                        path: destActiveTab.path,
                        entries: destActiveTab.entries,
                        selected: destActiveTab.selected
                    }
                },
                activePanel: destPanelId
            };
        }),
});
