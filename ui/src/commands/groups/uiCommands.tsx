import { commandRegistry } from "../CommandRegistry";
import { useAppStore } from "../../store/useAppStore";
import { setPanelPath } from "../../ipc/commands";
import { DirectoryEntry } from "../../ipc/types";
import { getErrorMessage } from "../../utils/errorUtils";

export function registerUiCommands() {
    commandRegistry.register({
        id: "ui.selectAll",
        label: "Select All",
        shortcut: "Ctrl + A",
        isVisible: (ctx) => ctx.target === null,
        execute: (ctx) => {
            const state = useAppStore.getState();
            if (state.activePanel === ctx.panelId) {
                // Entries live in React Query, not in the store.
                // We use the selection context to pass all paths from the shortcut handler.
                // For now, set selection to all paths from ctx.selection if available.
                state.selectAll(ctx.panelId, ctx.selection);
            }
            return Promise.resolve();
        }
    });

    commandRegistry.register({
        id: "ui.properties",
        label: "Properties",
        shortcut: "Alt + Enter",
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: (ctx) => {
            const state = useAppStore.getState();
            if (ctx.target) {
                state.setDetailsModal(ctx.target);
            } else {
                const panel = state.panels[ctx.panelId];
                state.setDetailsModal({
                    path: panel.path,
                    name: panel.path.split(/[/\\]/).filter(Boolean).pop() ?? "Root",
                    name_no_ext: panel.path.split(/[/\\]/).filter(Boolean).pop() ?? "Root",
                    ext: "",
                    is_dir: true,
                    size: 0,
                    formatted_size: "",
                    modified: Date.now() / 1000,
                    formatted_date: "",
                    created: Date.now() / 1000,
                    formatted_created: "",
                    owner: "",
                    permissions: "",
                    is_system: false,
                    restricted: false,
                    has_subdirs: true,
                } as DirectoryEntry);
            }
            return Promise.resolve();
        }
    });

    commandRegistry.register({
        id: "ui.navigateRight",
        label: "Navigate Right",
        execute: (ctx) => {
            const state = useAppStore.getState();
            const layout = state.layout;
            const idx = layout.indexOf(ctx.panelId);
            if (idx !== -1 && idx < layout.length - 1) {
                state.setActivePanel(layout[idx + 1]);
            }
            return Promise.resolve();
        }
    });

    commandRegistry.register({
        id: "ui.navigateLeft",
        label: "Navigate Left",
        execute: (ctx) => {
            const state = useAppStore.getState();
            const layout = state.layout;
            const idx = layout.indexOf(ctx.panelId);
            if (idx !== -1 && idx > 0) {
                state.setActivePanel(layout[idx - 1]);
            }
            return Promise.resolve();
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
        execute: (ctx) => {
            const state = useAppStore.getState();
            let allPanels = state.layout;
            
            // First, find if any panel is currently in quick-view mode
            let quickViewPanelId: string | null = null;
            for (const pid of allPanels) {
                const p = state.panels[pid];
                const activeTab = p.tabs[p.activeTabIndex];
                if (activeTab.viewMode === "quick-view") {
                    quickViewPanelId = pid;
                    break;
                }
            }

            if (quickViewPanelId) {
                // If there's an active quick-view, turn it off
                state.setViewMode(quickViewPanelId, "list");
                
                // If focus is somehow on the quick-view panel itself, restore focus to the other panel
                if (state.activePanel === quickViewPanelId) {
                    const other = allPanels.find(p => p !== quickViewPanelId);
                    if (other) {
                        state.setActivePanel(other);
                    }
                }
                return Promise.resolve();
            }

            // Otherwise, we want to enable quick-view
            if (allPanels.length < 2) {
                state.splitPanel(ctx.panelId);
                // Keep focus on the origin panel
                state.setActivePanel(ctx.panelId);
                allPanels = useAppStore.getState().layout;
            }

            const inactivePanelId = allPanels.find(p => p !== ctx.panelId);
            if (inactivePanelId) {
                state.setViewMode(inactivePanelId, "quick-view");
            }
            return Promise.resolve();
        }
    });
}
