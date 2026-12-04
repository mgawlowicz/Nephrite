import { StateCreator } from "zustand";
import { AppState, PanelSlice, PanelState } from "../types";
import { unwatchPanel } from "../../ipc/commands";

const defaultPanelState = (id: string): PanelState => ({
    path: "",
    selected: [],
    previewingFilePath: null,
    sortKey: "type",
    sortDir: "asc",
    tabs: [{ id: `tab-${id}-1`, path: "", selected: [], viewMode: "list" }],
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
        { set((state) => {
            const panel = state.panels[panelId];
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
        }); },

    setPanel: (panelId, data) =>
        { set((state) => {
            const panel = state.panels[panelId];
            const newTabs = [...panel.tabs];
            const activeIdx = panel.activeTabIndex;

            if (newTabs[activeIdx]) {
                newTabs[activeIdx] = {
                    ...newTabs[activeIdx],
                    ...(data.path !== undefined && { path: data.path }),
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
        }); },

    setActivePanel: (panelId) => { set({ activePanel: panelId }); },

    setEditingPath: (panelId, path) =>
        { set((state) => ({
            editingPaths: {
                ...state.editingPaths,
                [panelId]: path
            }
        })); },

    setFilter: (panelId, query) =>
        { set((state) => ({
            panels: {
                ...state.panels,
                [panelId]: { ...state.panels[panelId], filterQuery: query },
            }
        })); },

    setFilterType: (panelId, type) =>
        { set((state) => ({
            panels: {
                ...state.panels,
                [panelId]: { ...state.panels[panelId], filterType: type },
            }
        })); },

    setIsFilterActive: (panelId, active) =>
        { set((state) => {
            const panel = state.panels[panelId];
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
        }); },

    toggleFilter: (panelId) =>
        { set((state) => {
            const panel = state.panels[panelId];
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
        }); },

    setSortGrouped: (panelId, grouped) =>
        { set((state) => ({
            panels: {
                ...state.panels,
                [panelId]: { ...state.panels[panelId], sortGrouped: grouped },
            }
        })); },

    setIsSortActive: (panelId, active) =>
        { set((state) => {
            const panel = state.panels[panelId];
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
        }); },

    toggleSort: (panelId) =>
        { set((state) => {
            const panel = state.panels[panelId];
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
        }); },

    splitPanel: (panelId) => 
        { set((state) => {
            if (state.layout.length >= 2) return state; // Only 2 columns max

            const targetColIdx = state.layout.indexOf(panelId);
            if (targetColIdx === -1) return state; 
            
            const newId = `panel-${String(Date.now())}`;
            const originPanel = state.panels[panelId];

            const newPanelState = {
                ...defaultPanelState(newId),
                path: originPanel.path,
                selected: [...originPanel.selected],
                tabs: originPanel.tabs.map((t) => ({ ...t, id: `tab-${newId}-${String(Math.random())}` })),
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
        }); },

    closePanel: (panelId) => {
        let closed = false;
        set((state) => {
            // Can't close if only 1 panel remains
            if (state.layout.length <= 1) return state;

            const newLayout = state.layout.filter(id => id !== panelId);
            if (newLayout.length === state.layout.length) return state;

            closed = true;
            const { [panelId]: _removed, ...remainingPanels } = state.panels;

            let newActive = state.activePanel;
            if (newActive === panelId) {
                newActive = newLayout[newLayout.length - 1];
            }

            return {
                layout: newLayout,
                panels: remainingPanels,
                activePanel: newActive
            };
        });
        if (closed) void unwatchPanel(panelId);
    },

    moveTabToNewPanel: (srcPanelId, srcIndex, position) => {
        const unwatchIds: string[] = [];
        set((state) => {
            const srcPanel = state.panels[srcPanelId];
            if (!srcPanel) return state;

            const newSrcTabs = [...srcPanel.tabs];
            const [movedTab] = newSrcTabs.splice(srcIndex, 1);

            const isLastPanel = Object.keys(state.panels).length <= 1;

            // If source panel is now empty and not the last panel, we close it
            const newPanels = { ...state.panels };
            let newLayout = [...state.layout];

            if (newSrcTabs.length === 0 && !isLastPanel) {
                const { [srcPanelId]: _removed, ...rest } = newPanels;
                Object.assign(newPanels, rest);
                // Remove the src panel key
                Reflect.deleteProperty(newPanels, srcPanelId);
                newLayout = newLayout.filter(id => id !== srcPanelId);
                unwatchIds.push(srcPanelId);
            } else if (newSrcTabs.length === 0 && isLastPanel) {
                // If it was the last panel, don't close it, just add a default tab
                newSrcTabs.push({ id: Math.random().toString(), path: "", selected: [], viewMode: "list" });
                newPanels[srcPanelId] = {
                    ...srcPanel,
                    tabs: newSrcTabs,
                    activeTabIndex: 0,
                    path: "",
                    selected: []
                };
            } else {
                // Update source panel with remaining tabs
                let newActiveIdx = srcPanel.activeTabIndex;
                if (newActiveIdx >= newSrcTabs.length) newActiveIdx = newSrcTabs.length - 1;
                const activeTab = newSrcTabs[newActiveIdx];
                newPanels[srcPanelId] = {
                    ...srcPanel,
                    tabs: newSrcTabs,
                    activeTabIndex: newActiveIdx,
                    path: activeTab.path,
                    selected: activeTab.selected
                };
            }

            // Create new panel
            const newId = `panel-${String(Date.now())}`;
            const newPanelState: PanelState = {
                ...defaultPanelState(newId),
                path: movedTab.path,
                selected: movedTab.selected,
                tabs: [movedTab],
                activeTabIndex: 0,
            };

            newPanels[newId] = newPanelState;

            // Update layout based on position
            if (position === 'left') {
                newLayout = [newId, ...newLayout];
            } else {
                newLayout = [...newLayout, newId];
            }

            // Limit to 2 panels for now as per current layout horizontal constraint
            if (newLayout.length > 2) {
                if (position === 'left') {
                    // Remove the rightmost panel
                    const removedId = newLayout.pop();
                    if (removedId) {
                        Reflect.deleteProperty(newPanels, removedId);
                        unwatchIds.push(removedId);
                    }
                } else {
                    // Remove the leftmost panel
                    const removedId = newLayout.shift();
                    if (removedId) {
                        Reflect.deleteProperty(newPanels, removedId);
                        unwatchIds.push(removedId);
                    }
                }
            }

            return {
                panels: newPanels,
                layout: newLayout,
                activePanel: newId
            };
        });
        for (const id of unwatchIds) {
            void unwatchPanel(id);
        }
    }
});
