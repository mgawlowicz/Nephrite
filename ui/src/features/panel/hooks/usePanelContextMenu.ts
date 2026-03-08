import { useCallback } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { DirectoryEntry } from "../../../ipc/types";
import { buildPanelContextMenu } from "../../../ui/context-menu/buildContextMenu";
import { CommandContext } from "../../../commands/types";

export const usePanelContextMenu = (panelId: "left" | "right") => {
    const panel = useAppStore((state) => (panelId === "left" ? state.leftPanel : state.rightPanel));
    const selectSingle = useAppStore((s) => s.selectSingle);
    const clearSelection = useAppStore((s) => s.clearSelection);
    const showContextMenu = useAppStore((s) => s.showContextMenu);

    const handleContextMenu = useCallback((e: React.MouseEvent, entry: DirectoryEntry) => {
        e.preventDefault();
        e.stopPropagation();

        const isSelected = panel.selected.includes(entry.path);
        if (!isSelected) {
            selectSingle(panelId, entry.path);
        }

        // Wait for selection state to be updated if it wasn't selected
        const currentSelection = isSelected ? panel.selected : [entry.path];

        const context: CommandContext = {
            panelId,
            target: entry,
            selection: currentSelection,
        };

        const items = buildPanelContextMenu(context);
        showContextMenu(e.clientX, e.clientY, items, context);
    }, [panelId, panel.selected, selectSingle, showContextMenu]);

    const handleEmptyContextMenu = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        clearSelection(panelId);

        const context: CommandContext = {
            panelId,
            target: null,
            selection: [],
        };

        const items = buildPanelContextMenu(context);
        showContextMenu(e.clientX, e.clientY, items, context);
    }, [panelId, clearSelection, showContextMenu]);

    return { handleContextMenu, handleEmptyContextMenu };
};
