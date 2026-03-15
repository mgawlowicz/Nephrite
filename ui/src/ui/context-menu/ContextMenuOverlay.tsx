import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAppStore } from "../../store/useAppStore";
import { MenuItem, CommandContext } from "../../commands/types";
import { commandRegistry } from "../../commands/CommandRegistry";
import styles from "./ContextMenuOverlay.module.css";
// We'll reuse the ContextItem component layout or write a new one
import { ContextItem } from "./ContextItem";
import { ContextGroup } from "./ContextGroup";

export function ContextMenuOverlay() {
    const contextMenuState = useAppStore((state) => state.contextMenu);
    const hideContextMenu = useAppStore((state) => state.hideContextMenu);
    const menuRef = useRef<HTMLDivElement>(null);

    const [position, setPosition] = useState({ x: -10000, y: -10000 });
    const [lastState, setLastState] = useState(contextMenuState);

    // If the menu state has changed, reset position immediately during render
    if (contextMenuState !== lastState) {
        setLastState(contextMenuState);
        setPosition({ x: -10000, y: -10000 });
    }

    useEffect(() => {
        if (!contextMenuState) return;

        // Calculate safe position (avoid going off screen)
        const updatePosition = () => {
            if (!menuRef.current) return;
            const rect = menuRef.current.getBoundingClientRect();
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;

            let newX = contextMenuState.x;
            let newY = contextMenuState.y;

            if (newY + rect.height > viewportHeight) {
                newY = Math.max(0, contextMenuState.y - rect.height);
            }
            if (newX + rect.width > viewportWidth) {
                newX = Math.max(0, viewportWidth - rect.width - 8);
            }
            setPosition({ x: newX, y: newY });
        };

        // Delay to allow DOM render before measuring
        requestAnimationFrame(updatePosition);

    }, [contextMenuState]);

    useEffect(() => {
        const handleGlobalClick = (e: MouseEvent) => {
            // If click is outside the menu, hide it
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                hideContextMenu();
            }
        };
        const handleGlobalKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") hideContextMenu();
        };

        if (contextMenuState) {
            // Use capture phase to ensure we close even if child elements call stopPropagation()
            window.addEventListener("mousedown", handleGlobalClick, true);
            window.addEventListener("keydown", handleGlobalKeyDown);
            window.addEventListener("resize", hideContextMenu);
        }

        return () => {
            window.removeEventListener("mousedown", handleGlobalClick, true);
            window.removeEventListener("keydown", handleGlobalKeyDown);
            window.removeEventListener("resize", hideContextMenu);
        };
    }, [contextMenuState, hideContextMenu]);

    if (!contextMenuState) return null;

    // Group items by separators
    const itemGroups: MenuItem[][] = [];
    let currentGroup: MenuItem[] = [];

    contextMenuState.items.forEach((item: MenuItem) => {
        if (item.type === 'separator') {
            if (currentGroup.length > 0) {
                itemGroups.push([...currentGroup]);
                currentGroup = [];
            }
        } else {
            // Check visibility
            let isVisible = true;
            if (item.type === "action") {
                const cmd = commandRegistry.get(item.commandId);
                if (cmd?.isVisible && !cmd.isVisible(contextMenuState.context)) {
                    isVisible = false;
                }
            }
            // custom_actions are always visible

            if (isVisible) {
                currentGroup.push(item);
            }
        }
    });

    if (currentGroup.length > 0) {
        itemGroups.push(currentGroup);
    }

    return createPortal(
        <div
            ref={menuRef}
            className={`${styles.contextMenu} context-menu`}
            style={{
                top: position.y,
                left: position.x,
                visibility: position.x <= -1000 ? 'hidden' : 'visible'
            }}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onMouseDown={(e) => e.stopPropagation()} // Prevent clicking inside menu from closing it
        >
            {itemGroups.map((group, index) => (
                <ContextGroup
                    key={index}
                    items={group}
                    context={contextMenuState.context}
                    hideMenu={hideContextMenu}
                />
            ))}
        </div>,
        document.body
    );
}
