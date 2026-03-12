import { getErrorMessage } from "../../utils/errorUtils";
import { StateCreator } from "zustand";
import { AppState, ConnectionSlice } from "../types";
import { getConnections, saveConnection, removeConnection as removeConn, ConnectionProfile } from "../../ipc/commands";
import { isUnderPath } from "../../utils/pathUtils";

export const createConnectionSlice: StateCreator<
    AppState,
    [],
    [],
    ConnectionSlice
> = (set, get) => ({
    connections: [],

    loadConnections: async () => {
        try {
            const connections = await getConnections();
            set({ connections });
        } catch (e: unknown) {
            get().addToast(`Failed to load connections: ${getErrorMessage(e)}`, "error");
        }
    },

    addConnection: async (profile: ConnectionProfile) => {
        try {
            await saveConnection(profile);
            await get().loadConnections();
            get().addToast(`Connection ${profile.label} saved!`, "success");
        } catch (e: unknown) {
            get().addToast(`Failed to save connection: ${getErrorMessage(e)}`, "error");
        }
    },

    removeConnection: async (id: string) => {
        try {
            // Redirect tabs pointing to this connection before removing it
            set((state) => {
                const ftpPrefix = `ftp://${id}`;
                const newPanels = { ...state.panels };
                let panelsChanged = false;

                for (const [panelId, panel] of Object.entries(newPanels)) {
                    let tabsChanged = false;
                    const newTabs = panel.tabs.map((tab) => {
                        if (isUnderPath(ftpPrefix, tab.path)) {
                            tabsChanged = true;
                            return { ...tab, path: "", entries: [], selected: [] };
                        }
                        return tab;
                    });

                    if (tabsChanged) {
                        panelsChanged = true;
                        const activeTab = newTabs[panel.activeTabIndex];
                        newPanels[panelId] = {
                            ...panel,
                            tabs: newTabs,
                            path: activeTab.path,
                            entries: activeTab.entries,
                            selected: activeTab.selected,
                            lastSequenceId: panel.lastSequenceId + 1000 // Barrier to block stale events
                        };
                    }
                }

                return panelsChanged ? { panels: newPanels } : {};
            });

            await removeConn(id);
            await get().loadConnections();
            get().addToast("Connection removed", "info");
        } catch (e: unknown) {
            get().addToast(`Failed to remove connection: ${getErrorMessage(e)}`, "error");
        }
    }
});
