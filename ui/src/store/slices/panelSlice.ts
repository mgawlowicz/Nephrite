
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
        availableSpace: null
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
        availableSpace: null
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
});
