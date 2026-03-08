
import { StateCreator } from "zustand";
import { AppState, PanelSlice, getPanelKey } from "../types";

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
        set((state) => {
            const key = getPanelKey(panelId);
            return {
                [key]: { ...state[key], viewMode: mode },
            };
        }),

    setPanel: (panelId, data) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const panel = state[key];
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
                [key]: {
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
        set((state) => {
            const key = getPanelKey(panelId);
            return { [key]: { ...state[key], filterQuery: query } };
        }),

    setFilterType: (panelId, type) =>
        set((state) => {
            const key = getPanelKey(panelId);
            return { [key]: { ...state[key], filterType: type } };
        }),

    setFilterActive: (panelId, active) =>
        set((state) => {
            const key = getPanelKey(panelId);
            return {
                [key]: {
                    ...state[key],
                    isFilterActive: active,
                    isSortActive: active ? false : state[key].isSortActive,
                },
            };
        }),

    toggleFilter: (panelId) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const panel = state[key];
            return {
                [key]: {
                    ...panel,
                    isFilterActive: !panel.isFilterActive,
                    isSortActive: !panel.isFilterActive ? false : panel.isSortActive,
                },
            };
        }),

    setSortGrouped: (panelId, grouped) =>
        set((state) => {
            const key = getPanelKey(panelId);
            return { [key]: { ...state[key], sortGrouped: grouped } };
        }),

    setSortActive: (panelId, active) =>
        set((state) => {
            const key = getPanelKey(panelId);
            return {
                [key]: {
                    ...state[key],
                    isSortActive: active,
                    isFilterActive: active ? false : state[key].isFilterActive,
                },
            };
        }),

    toggleSort: (panelId) =>
        set((state) => {
            const key = getPanelKey(panelId);
            const panel = state[key];
            return {
                [key]: {
                    ...panel,
                    isSortActive: !panel.isSortActive,
                    isFilterActive: !panel.isSortActive ? false : panel.isFilterActive,
                },
            };
        }),
});
