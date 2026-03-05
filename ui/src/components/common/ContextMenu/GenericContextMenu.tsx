import React from "react";
import styles from "./genericContextMenu.module.css";
import { ContextGroup } from "../../main-view/panel/overlays/context-menu/ContextGroup";
import { ContextItem } from "../../main-view/panel/overlays/context-menu/context-item/ContextItem";

export interface ContextMenuConfig {
    groups?: {
        label: string;
        shortcut?: string;
        icon?: React.ReactNode | string;
        disabled?: boolean;
        onClick: () => void;
    }[][];
    details?: {
        label: string;
        shortcut?: string;
        icon?: React.ReactNode | string;
        onClick: () => void;
    };
}

interface GenericContextMenuProps {
    x: number;
    y: number;
    config: ContextMenuConfig;
    onClose: () => void;
}

export const GenericContextMenu: React.FC<GenericContextMenuProps> = ({ x, y, config, onClose }) => {
    return (
        <div
            className={`${styles.contextMenu} generic-context-menu`}
            style={{ position: "fixed", top: y, left: x }}
            onClick={(e) => {
                e.stopPropagation();
                onClose();
            }}
            onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
            }}
        >
            {config.groups && config.groups.map((group, i) => (
                <ContextGroup key={i} items={group} />
            ))}
            {config.details && (
                <ContextItem
                    label={config.details.label}
                    shortcut={config.details.shortcut}
                    icon={config.details.icon}
                    onClick={config.details.onClick}
                />
            )}
        </div>
    );
};
