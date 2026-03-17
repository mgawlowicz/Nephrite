import { StateCreator } from "zustand";
import { AppState, PanelSlice, PanelState } from "../types";

const defaultPanelState = (id: string): PanelState => ({
    path: "",
    entries: [],
    selected: [],
    previewingFilePath: null,
    sortKey: "type",
    sortDir: "asc",
    tabs: [{ id: `tab-${id}-1`, path: "", entries: [], selected: [], viewMode: "list" }],
    activeTabIndex: 0,
    loading: false,
    availableSpace: null,
    filterQuery: "",
    filterType: null,
    isFilterActive: false,
    isSortActive: false,
    sortGrouped: true,
    lastSequenceId: 0
});

export const createPanelSlice: StateCreator<AppState, [], [], PanelSlice> = (set) => ({
    panels: {
        "panel-1": defaultPanelState("panel-1"),
    },
    layout: ["panel-1"],
    activePanel: "panel-1",
    editingPaths: {},

    setViewMode: (panelId, mode) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            const newTabs = [...panel.tabs];
            if (newTabs[panel.activeTabIndex]) {
                newTabs[panel.activeTabIndex] = {
                    ...newTabs[panel.activeTabIndex],
                    viewMode: mode
                };
            }
            return {
                panels: {
                    ...state.panels,
                    [panelId]: { ...panel, tabs: newTabs },
                }
            };
        }),

    setPanel: (panelId, data) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            const newTabs = [...panel.tabs];
            const activeIdx = panel.activeTabIndex;

            if (newTabs[activeIdx]) {
                newTabs[activeIdx] = {
                    ...newTabs[activeIdx],
                    ...(data.path !== undefined && { path: data.path }),
                    ...(data.entries !== undefined && { entries: data.entries }),
                    ...(data.selected !== undefined && { selected: data.selected }),
                };
            }

            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        ...data,
                        tabs: newTabs
                    }
                }
            };
        }),

    setActivePanel: (panelId) => set({ activePanel: panelId }),

    setEditingPath: (panelId, path) =>
        set((state) => ({
            editingPaths: {
                ...state.editingPaths,
                [panelId]: path
            }
        })),

    setFilter: (panelId, query) =>
        set((state) => ({
            panels: {
                ...state.panels,
                [panelId]: { ...state.panels[panelId], filterQuery: query },
            }
        })),

    setFilterType: (panelId, type) =>
        set((state) => ({
            panels: {
                ...state.panels,
                [panelId]: { ...state.panels[panelId], filterType: type },
            }
        })),

    setIsFilterActive: (panelId, active) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        isFilterActive: active,
                        isSortActive: active ? false : panel.isSortActive,
                    }
                }
            };
        }),

    toggleFilter: (panelId) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        isFilterActive: !panel.isFilterActive,
                        isSortActive: !panel.isFilterActive ? false : panel.isSortActive,
                    }
                }
            };
        }),

    setSortGrouped: (panelId, grouped) =>
        set((state) => ({
            panels: {
                ...state.panels,
                [panelId]: { ...state.panels[panelId], sortGrouped: grouped },
            }
        })),

    setIsSortActive: (panelId, active) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        isSortActive: active,
                        isFilterActive: active ? false : panel.isFilterActive,
                    }
                }
            };
        }),

    toggleSort: (panelId) =>
        set((state) => {
            const panel = state.panels[panelId];
            if (!panel) return state;
            return {
                panels: {
                    ...state.panels,
                    [panelId]: {
                        ...panel,
                        isSortActive: !panel.isSortActive,
                        isFilterActive: !panel.isSortActive ? false : panel.isFilterActive,
                    }
                }
            };
        }),

    splitPanel: (panelId) => 
        set((state) => {
            if (state.layout.length >= 2) return state; // Only 2 columns max

            const targetColIdx = state.layout.indexOf(panelId);
            if (targetColIdx === -1) return state; 
            
            const newId = `panel-${Date.now()}`;
            const originPanel = state.panels[panelId];

            const newPanelState = {
                ...defaultPanelState(newId),
                path: originPanel.path,
                entries: originPanel.entries,
                selected: [...originPanel.selected],
                tabs: originPanel.tabs.map((t) => ({ ...t, id: `tab-${newId}-${Math.random()}` })),
                activeTabIndex: originPanel.activeTabIndex,
            };

            const newLayout = [...state.layout];
            newLayout.splice(targetColIdx + 1, 0, newId);

            return {
                layout: newLayout,
                panels: {
                    ...state.panels,
                    [newId]: newPanelState
                },
                activePanel: newId
            };
        }),

    closePanel: (panelId) => 
        set((state) => {
            // Can't close if only 1 panel remains
            if (state.layout.length <= 1) return state;

            const newLayout = state.layout.filter(id => id !== panelId);
            if (newLayout.length === state.layout.length) return state;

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
        })
});
