import { commandRegistry } from "../CommandRegistry";
import { getErrorMessage } from "../../utils/errorUtils";
import { useAppStore } from "../../store/useAppStore";
import { handleRevealInExplorer, openTerminal } from "../../ipc/commands";

export function registerSysCommands() {
    commandRegistry.register({
        id: "sys.reveal",
        label: (ctx) => ctx.selection.length > 1 ? `Reveal ${ctx.selection.length.toString()} in Explorer` : (ctx.target === null ? "Open Here in Explorer" : "Reveal in Explorer"),
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const path = ctx.target ? ctx.target.path : useAppStore.getState().panels[ctx.panelId]?.path;
            if (path) {
                try {
                    await handleRevealInExplorer(path);
                } catch (err: unknown) {
                    useAppStore.getState().addToast(`Failed to reveal in Explorer: ${getErrorMessage(err)}`, "error");
                }
            }
        }
    });

    commandRegistry.register({
        id: "sys.terminal",
        label: "Open Terminal Here",
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const path = ctx.target ? ctx.target.path : useAppStore.getState().panels[ctx.panelId]?.path;
            if (path) {
                try {
                    await openTerminal(path);
                } catch (err: unknown) {
                    useAppStore.getState().addToast(`Failed to open terminal: ${getErrorMessage(err)}`, "error");
                }
            }
        }
    });

    commandRegistry.register({
        id: "sys.copyPath",
        label: (ctx) => ctx.selection.length > 1 ? "Copy Paths" : "Copy Path",
        isVisible: (ctx) => ctx.target !== null,
        execute: (ctx) => {
            void navigator.clipboard.writeText(ctx.selection.join("\n")).then(() => {
                const message = ctx.selection.length > 1 ? `${ctx.selection.length.toString()} paths copied to clipboard` : "Path copied to clipboard";
                useAppStore.getState().addToast(message, "success");
            }).catch((err: unknown) => {
                useAppStore.getState().addToast(`Failed to copy paths: ${getErrorMessage(err)}`, "error");
            });
            return Promise.resolve();
        }
    });

    commandRegistry.register({
        id: "sys.archive",
        label: "Archive / Compress...",
        isVisible: (ctx) => ctx.target !== null,
        execute: (ctx) => {
            useAppStore.getState().addToast(`Archive ${ctx.selection.length.toString()} items (Placeholder)`, "info");
            return Promise.resolve();
        }
    });
}
