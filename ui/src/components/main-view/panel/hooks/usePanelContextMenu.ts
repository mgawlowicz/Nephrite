
import { useState, useEffect, useCallback } from "react";
import { useAppStore, DirectoryEntry } from "../../../../store/useAppStore";

export const usePanelContextMenu = (panelId: "left" | "right") => {
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; entry: DirectoryEntry } | null>(null);
    const panel = useAppStore((state) => (panelId === "left" ? state.leftPanel : state.rightPanel));
    const selectSingle = useAppStore((s) => s.selectSingle);

    const handleContextMenu = useCallback((e: React.MouseEvent, entry: DirectoryEntry) => {
        e.preventDefault();
        e.stopPropagation();

        const isSelected = panel.selected.includes(entry.path);
        if (!isSelected) {
            selectSingle(panelId, entry.path);
        }

        const menuWidth = 267;
        const menuHeight = 340;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        let posX = e.clientX;
        let posY = e.clientY;

        if (posY + menuHeight > viewportHeight) posY = posY - menuHeight;
        if (posX + menuWidth > viewportWidth) posX = viewportWidth - menuWidth - 8;

        setContextMenu({ x: posX, y: posY, entry });
    }, [panelId, panel.selected, selectSingle]);

    const closeContextMenu = useCallback(() => setContextMenu(null), []);

    useEffect(() => {
        const handleOutsideClick = (e: MouseEvent) => {
            if (contextMenu && !(e.target as HTMLElement).closest(".context-menu")) {
                closeContextMenu();
            }
        };
        document.addEventListener("mouseup", handleOutsideClick);
        return () => document.removeEventListener("mouseup", handleOutsideClick);
    }, [contextMenu, closeContextMenu]);

    return { contextMenu, handleContextMenu, closeContextMenu };
};
