
import { StateCreator } from "zustand";
import { AppState, DashboardSlice } from "../types";

export const createDashboardSlice: StateCreator<AppState, [], [], DashboardSlice> = (set) => ({
    dashboardModal: {
        type: null,
        data: null,
    },

    setDashboardModal: (type, data = null) => set({
        dashboardModal: { type, data }
    }),
});
