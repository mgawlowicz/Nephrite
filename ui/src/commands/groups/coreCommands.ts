import { commandRegistry } from "../CommandRegistry";
import { getErrorMessage } from "../../utils/errorUtils";
import { useAppStore } from "../../store/useAppStore";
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
            if (ctx.target.is_dir) {
                const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
                state.setPanel(ctx.panelId, { loading: true });
                state.logRecentActivity?.(ctx.target.path, true);
                try {
                    await setPanelPath(ctx.panelId, ctx.target.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
                } catch (err: unknown) {
                    state.addToast(`Access denied: ${getErrorMessage(err)}`, "warning");
                    state.setPanel(ctx.panelId, { loading: false });
                }
            } else {
                state.logRecentActivity?.(ctx.target.path, false);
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
        isVisible: (ctx) => ctx.target !== null && ctx.target.is_dir,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            const targetId = ctx.panelId;
            const targetPanelObj = targetId === "left" ? state.leftPanel : state.rightPanel;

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
        isVisible: (ctx) => ctx.target !== null && ctx.target.is_dir,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            const targetId = ctx.panelId === "left" ? "right" : "left";
            const targetPanelObj = targetId === "left" ? state.leftPanel : state.rightPanel;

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
}
