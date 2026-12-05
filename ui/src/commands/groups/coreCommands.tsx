import { commandRegistry } from "../CommandRegistry";
import { getErrorMessage } from "../../utils/errorUtils";
import { useAppStore } from "../../store/useAppStore";
import { getOtherPanelId } from "../../store/types";
import { handleOpenFileDefault, handleOpenWithDialog, setPanelPath } from "../../ipc/commands";

export function registerCoreCommands() {
    commandRegistry.register({
        id: "core.open",
        label: "Open",
        shortcut: "Enter",
        isVisible: (ctx) => ctx.target !== null,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            if (ctx.target.offline) {
                state.addToast("Location is currently offline or unavailable", "warning");
                return;
            }
            if (ctx.target.is_dir) {
                const panel = state.panels[ctx.panelId];
                state.setPanel(ctx.panelId, { loading: true });
                void state.logRecentActivity?.(ctx.target.path, true);
                try {
                    await setPanelPath(ctx.panelId, ctx.target.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
                } catch (err: unknown) {
                    state.addToast(`Access denied: ${getErrorMessage(err)}`, "warning");
                    state.setPanel(ctx.panelId, { loading: false });
                }
            } else {
                void state.logRecentActivity?.(ctx.target.path, false);
                await handleOpenFileDefault(ctx.target.path);
            }
        }
    });

    commandRegistry.register({
        id: "core.openWith",
        label: "Open With...",
        isVisible: (ctx) => ctx.target !== null && !ctx.target.is_dir,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            if (ctx.target) await handleOpenWithDialog(ctx.target.path);
        }
    });

    commandRegistry.register({
        id: "core.openInNewTab",
        label: "Open in New Tab",
        shortcut: "Middle Click",
        isVisible: (ctx) => ctx.target?.is_dir === true,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            const targetId = ctx.panelId;
            const targetPanelObj = state.panels[targetId];

            state.addTab(targetId, ctx.target.path);
            state.setPanel(targetId, { loading: true });
            try {
                await setPanelPath(targetId, ctx.target.path, targetPanelObj.sortKey, targetPanelObj.sortDir, targetPanelObj.sortGrouped);
            } catch (err: unknown) {
                state.addToast(`Access Denied: Could not open "${ctx.target.path}". \n${getErrorMessage(err)}`, "warning");
                state.setPanel(targetId, { loading: false });
            }
        }
    });

    commandRegistry.register({
        id: "core.openInOtherPanel",
        label: "Open in Other Panel",
        shortcut: "Ctrl + >",
        isVisible: (ctx) => ctx.target?.is_dir === true,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            
            let targetId = getOtherPanelId(state, ctx.panelId);
            if (targetId === ctx.panelId && Object.keys(state.panels).length === 1) {
                state.splitPanel(ctx.panelId);
                targetId = useAppStore.getState().activePanel;
            }
            
            const targetPanelObj = useAppStore.getState().panels[targetId];

            useAppStore.getState().addTab(targetId, ctx.target.path);
            useAppStore.getState().setPanel(targetId, { loading: true });
            try {
                await setPanelPath(targetId, ctx.target.path, targetPanelObj.sortKey, targetPanelObj.sortDir, targetPanelObj.sortGrouped);
            } catch (err: unknown) {
                useAppStore.getState().addToast(`Access Denied: Could not open "${ctx.target.path}". \n${getErrorMessage(err)}`, "warning");
                useAppStore.getState().setPanel(targetId, { loading: false });
            }
        }
    });

    commandRegistry.register({
        id: "core.quickLook",
        label: "Quick Look",
        shortcut: "Space",
        isVisible: (ctx) => ctx.target !== null,
        execute: (ctx) => {
            const state = useAppStore.getState();
            if (ctx.target) {
                state.setQuickLookEntry(ctx.target);
            }
            return Promise.resolve();
        }
    });
}
