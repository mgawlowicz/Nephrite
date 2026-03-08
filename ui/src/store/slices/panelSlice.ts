
import { StateCreator } from "zustand";
import { AppState, PanelSlice } from "../types";

export const createPanelSlice: StateCreator<AppState, [], [], PanelSlice> = (set) => ({
    leftPanel: {
        path: "",
        entries: [],
        selected: [],
        viewMode: "list",
        sortKey: "type",
        sortDir: "asc",
        tabs: [{ id: "init-left", path: "", entries: [], selected: [] }],
        activeTabIndex: 0,
        loading: false,
        availableSpace: null,
        filterQuery: "",
        filterType: null,
        isFilterActive: false,
        isSortActive: false,
        sortGrouped: true
    },
    rightPanel: {
        path: "",
        entries: [],
        selected: [],
        viewMode: "list",
        sortKey: "type",
        sortDir: "asc",
        tabs: [],
        activeTabIndex: 0,
        loading: false,
        availableSpace: null,
        filterQuery: "",
        filterType: null,
        isFilterActive: false,
        isSortActive: false,
        sortGrouped: true
    },
    activePanel: "left",
    leftEditingPath: null,
    rightEditingPath: null,

    setViewMode: (panelId, mode) =>
        set((state) => ({
            [panelId === "left" ? "leftPanel" : "rightPanel"]: {
                ...state[panelId === "left" ? "leftPanel" : "rightPanel"],
                viewMode: mode,
            },
        })),

    setPanel: (panelId, data) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            const newTabs = [...panel.tabs];
            const activeIdx = panel.activeTabIndex;

            // Only update the active tab if it exists
            if (newTabs[activeIdx]) {
                newTabs[activeIdx] = {
                    ...newTabs[activeIdx],
                    // Only spread tab-relevant properties from data
                    ...(data.path !== undefined && { path: data.path }),
                    ...(data.entries !== undefined && { entries: data.entries }),
                    ...(data.selected !== undefined && { selected: data.selected }),
                };
            }

            return {
                [panelKey]: {
                    ...panel,
                    ...data,
                    tabs: newTabs
                },
            };
        }),

    setActivePanel: (panelId) => set({ activePanel: panelId }),

    setEditingPath: (panelId, path) =>
        set((state) => ({
            leftEditingPath: panelId === "left" ? path : state.leftEditingPath,
            rightEditingPath: panelId === "right" ? path : state.rightEditingPath,
        })),

    setFilter: (panelId, query) =>
        set((state) => ({
            [panelId === "left" ? "leftPanel" : "rightPanel"]: {
                ...state[panelId === "left" ? "leftPanel" : "rightPanel"],
                filterQuery: query,
            },
        })),

    setFilterType: (panelId, type) =>
        set((state) => ({
            [panelId === "left" ? "leftPanel" : "rightPanel"]: {
                ...state[panelId === "left" ? "leftPanel" : "rightPanel"],
                filterType: type,
            },
        })),

    setFilterActive: (panelId, active) =>
        set((state) => ({
            [panelId === "left" ? "leftPanel" : "rightPanel"]: {
                ...state[panelId === "left" ? "leftPanel" : "rightPanel"],
                isFilterActive: active,
                // Close sort if filter is opening
                isSortActive: active ? false : state[panelId === "left" ? "leftPanel" : "rightPanel"].isSortActive,
            },
        })),

    toggleFilter: (panelId) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            return {
                [panelKey]: {
                    ...panel,
                    isFilterActive: !panel.isFilterActive,
                    // Close sort when toggling filter ON
                    isSortActive: !panel.isFilterActive ? false : panel.isSortActive,
                },
            };
        }),

    setSortGrouped: (panelId, grouped) =>
        set((state) => ({
            [panelId === "left" ? "leftPanel" : "rightPanel"]: {
                ...state[panelId === "left" ? "leftPanel" : "rightPanel"],
                sortGrouped: grouped,
            },
        })),

    setSortActive: (panelId, active) =>
        set((state) => ({
            [panelId === "left" ? "leftPanel" : "rightPanel"]: {
                ...state[panelId === "left" ? "leftPanel" : "rightPanel"],
                isSortActive: active,
                // Close filter if sort is opening
                isFilterActive: active ? false : state[panelId === "left" ? "leftPanel" : "rightPanel"].isFilterActive,
            },
        })),

    toggleSort: (panelId) =>
        set((state) => {
            const panelKey = panelId === "left" ? "leftPanel" : "rightPanel";
            const panel = state[panelKey];
            return {
                [panelKey]: {
                    ...panel,
                    isSortActive: !panel.isSortActive,
                    // Close filter when toggling sort ON
                    isFilterActive: !panel.isSortActive ? false : panel.isFilterActive,
                },
            };
        }),
});
