import React, { useState } from "react";
import styles from "./ContextMenuOverlay.module.css";
import { ContextGroup } from "./ContextGroup";
import { MenuItem, CommandContext } from "../../commands/types";
import { commandRegistry } from "../../commands/CommandRegistry";

import CaretRightIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";

interface ContextItemProps {
    item: MenuItem;
    context: CommandContext;
    hideMenu: () => void;
}

export const ContextItem: React.FC<ContextItemProps> = ({ item, context, hideMenu }) => {
    const [showSubmenu, setShowSubmenu] = useState(false);
    const [isLeft, setIsLeft] = useState(false);
    const itemRef = React.useRef<HTMLDivElement>(null);
    const submenuRef = React.useRef<HTMLDivElement>(null);

    React.useLayoutEffect(() => {
        if (showSubmenu && submenuRef.current && itemRef.current) {
            const submenu = submenuRef.current;

            submenu.style.left = 'calc(100% + 8px)';
            submenu.style.right = 'auto';
            submenu.style.top = '-5px';
            submenu.style.bottom = 'auto';

            const rect = submenu.getBoundingClientRect();
            const viewportWidth = window.innerWidth;
            const viewportHeight = window.innerHeight;

            let currentlyLeft = false;

            if (rect.right > viewportWidth) {
                submenu.style.left = 'auto';
                submenu.style.right = 'calc(100% + 8px)';
                currentlyLeft = true;
            }
            setIsLeft(currentlyLeft);

            if (rect.bottom > viewportHeight) {
                submenu.style.top = 'auto';
                submenu.style.bottom = '0';
            }
        }
    }, [showSubmenu]);

    if (item.type === 'separator') return null;

    let labelStr = "";
    let iconNode: React.ReactNode = null;
    let shortcutStr = "";
    let disabled = false;
    const isSubmenu = item.type === "submenu";

    if (item.type === "action") {
        const cmd = commandRegistry.get(item.commandId);
        if (!cmd) return null; // Command not found

        disabled = cmd.isEnabled ? !cmd.isEnabled(context) : false;
        if (item.disabled !== undefined) disabled = item.disabled; // Override

        const baseLabel = typeof cmd.label === "function" ? cmd.label(context) : cmd.label;
        labelStr = item.label || baseLabel;

        iconNode = item.icon || cmd.icon;
        shortcutStr = cmd.shortcut || "";
    } else if (item.type === "custom_action") {
        disabled = !!item.disabled;
        labelStr = item.label;
        iconNode = item.icon;
        shortcutStr = item.shortcut || "";
    } else if (item.type === "submenu") {
        labelStr = item.label;
        iconNode = item.icon;
    }

    return (
        <div
            ref={itemRef}
            className={`${styles.contextItem} ${disabled ? styles.disabled : ""}`}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onMouseEnter={() => { setShowSubmenu(true); }}
            onMouseLeave={() => { setShowSubmenu(false); }}
            onClick={(e) => {
                if (disabled) return;

                if (item.type === "action") {
                    commandRegistry.execute(item.commandId, context);
                    hideMenu();
                } else if (item.type === "custom_action") {
                    if (item.onClick) item.onClick(context);
                    hideMenu();
                } else if (isSubmenu) {
                    e.stopPropagation();
                }
            }}
        >
            <div className={styles.leftSection}>
                {iconNode && (
                    <div className={styles.iconWrapper}>
                        {typeof iconNode === "string" ? <img src={iconNode} alt={labelStr} /> : iconNode}
                    </div>
                )}
                <span className={styles.contextItemName}>{labelStr}</span>
            </div>

            <div className={styles.rightSection}>
                {shortcutStr && !isSubmenu && <span className={styles.contextItemKey}>{shortcutStr}</span>}
                {isSubmenu && (
                    <div className={styles.chevronWrapper}>
                        <CaretRightIcon className="strokeIcon" />
                    </div>
                )}
            </div>

            {isSubmenu && showSubmenu && (
                <div ref={submenuRef} className={`${styles.submenuWrapper} context-menu ${isLeft ? styles.leftOpen : ""}`}>
                    <ContextGroup
                        items={typeof item.items === 'function' ? item.items(context) : item.items}
                        context={context}
                        hideMenu={hideMenu}
                    />
                </div>
            )}
        </div>
    );
};
