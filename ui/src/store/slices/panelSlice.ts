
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
        loading: false
    },
    rightPanel: {
        path: "",
        entries: [],
        selected: [],
        viewMode: "list",
        sortKey: "type",
        sortDir: "asc",
        tabs: [{ id: "init-right", path: "", entries: [], selected: [] }],
        activeTabIndex: 0,
        loading: false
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

            newTabs[activeIdx] = {
                ...newTabs[activeIdx],
                ...data,
            };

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
