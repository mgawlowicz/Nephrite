import { commandRegistry } from "../CommandRegistry";
import { useAppStore } from "../../store/useAppStore";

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
                const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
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
}
