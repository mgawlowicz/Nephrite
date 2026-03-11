import { commandRegistry } from "../CommandRegistry";
import { useAppStore } from "../../store/useAppStore";
import { setPanelPath } from "../../ipc/commands";
import { getErrorMessage } from "../../utils/errorUtils";

export function registerUiCommands() {
    commandRegistry.register({
        id: "ui.selectAll",
        label: "Select All",
        shortcut: "Ctrl + A",
        isVisible: (ctx) => ctx.target === null,
        execute: async (ctx) => {
            useAppStore.getState().selectAll(ctx.panelId);
        }
    });

    commandRegistry.register({
        id: "ui.properties",
        label: "Properties",
        shortcut: "Alt + Enter",
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (ctx.target) {
                state.setDetailsModal(ctx.target);
            } else {
                const panel = state.panels[ctx.panelId];
                state.setDetailsModal({
                    path: panel.path,
                    name: panel.path.split(/[/\\]/).filter(Boolean).pop() || "Root",
                    name_no_ext: panel.path.split(/[/\\]/).filter(Boolean).pop() || "Root",
                    ext: "",
                    is_dir: true,
                    size: 0,
                    formatted_size: "",
                    modified: Date.now() / 1000,
                    formatted_date: "",
                    is_system: false,
                    restricted: false,
                    has_subdirs: true,
                });
            }
        }
    });

    commandRegistry.register({
        id: "ui.navigateRight",
        label: "Navigate Right",
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const layout = state.layout;
            const idx = layout.indexOf(ctx.panelId);
            if (idx !== -1 && idx < layout.length - 1) {
                state.setActivePanel(layout[idx + 1]);
            }
        }
    });

    commandRegistry.register({
        id: "ui.navigateLeft",
        label: "Navigate Left",
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const layout = state.layout;
            const idx = layout.indexOf(ctx.panelId);
            if (idx !== -1 && idx > 0) {
                state.setActivePanel(layout[idx - 1]);
            }
        }
    });

    commandRegistry.register({
        id: "ui.splitPanel",
        label: "Split Panel",
        shortcut: "Ctrl + /",
        execute: async (ctx) => {
            useAppStore.getState().splitPanel(ctx.panelId);
            const newPanelId = useAppStore.getState().activePanel;

            if (newPanelId !== ctx.panelId && ctx.selection.length === 1 && ctx.target) {
                if (ctx.target.is_dir) {
                    const panelObj = useAppStore.getState().panels[newPanelId];
                    useAppStore.getState().setPanel(newPanelId, { loading: true });
                    try {
                        await setPanelPath(newPanelId, ctx.target.path, panelObj.sortKey, panelObj.sortDir, panelObj.sortGrouped);
                    } catch (err: unknown) {
                        useAppStore.getState().addToast(`Error: ${getErrorMessage(err)}`, "error");
                        useAppStore.getState().setPanel(newPanelId, { loading: false });
                    }
                } else {
                    useAppStore.getState().addToast("File preview feature coming soon!", "info");
                }
            }
        }
    });

    commandRegistry.register({
        id: "ui.toggleQuickView",
        label: "Toggle Quick View",
        shortcut: "Ctrl + Q",
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const allPanels = Object.keys(state.panels);
            if (allPanels.length < 2) return;

            const inactivePanelId = allPanels.find(p => p !== ctx.panelId);
            if (!inactivePanelId) return;

            const inactivePanel = state.panels[inactivePanelId];
            if (inactivePanel.viewMode === "quick-view") {
                state.setViewMode(inactivePanelId, "list");
            } else {
                state.setViewMode(inactivePanelId, "quick-view");
            }
        }
    });
}
