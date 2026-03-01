import { useState, useEffect, useCallback } from "react";

export const useContextMenu = <T = any>() => {
    const [contextMenu, setContextMenu] = useState<{ x: number; y: number; item: T } | null>(null);

    const handleContextMenu = useCallback((e: React.MouseEvent, item: T) => {
        e.preventDefault();
        e.stopPropagation();

        const menuWidth = 220; // Default width of smaller context menus
        const menuHeight = 150; // Approximated height
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        let posX = e.clientX;
        let posY = e.clientY;

        if (posY + menuHeight > viewportHeight) posY = posY - menuHeight;
        if (posX + menuWidth > viewportWidth) posX = viewportWidth - menuWidth - 8;

        setContextMenu({ x: posX, y: posY, item });
    }, []);

    const closeContextMenu = useCallback(() => setContextMenu(null), []);

    useEffect(() => {
        const handleOutsideClick = (e: MouseEvent) => {
            if (contextMenu && !(e.target as HTMLElement).closest(".generic-context-menu")) {
                closeContextMenu();
            }
        };
        document.addEventListener("mouseup", handleOutsideClick);
        return () => document.removeEventListener("mouseup", handleOutsideClick);
    }, [contextMenu, closeContextMenu]);

    return { contextMenu, handleContextMenu, closeContextMenu };
};
