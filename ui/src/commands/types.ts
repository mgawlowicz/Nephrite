import { DirectoryEntry } from "../store/useAppStore";
import React from "react";

export interface CommandContext {
    panelId: "left" | "right";
    target: DirectoryEntry | null; // Right-clicked item (if any)
    selection: string[]; // Current selected paths
}

export interface Command {
    id: string;
    label: string | ((context: CommandContext) => string);
    icon?: React.ReactNode | string;
    shortcut?: string; // Display string (e.g. "Ctrl+C")
    execute: (context: CommandContext) => void | Promise<void>;
    isVisible?: (context: CommandContext) => boolean;
    isEnabled?: (context: CommandContext) => boolean;
}

export type MenuItemType = 'action' | 'custom_action' | 'separator' | 'submenu';

export interface BaseMenuItem {
    type: MenuItemType;
    id: string;
}

export interface ActionMenuItem extends BaseMenuItem {
    type: 'action';
    commandId: string; // References a command in the registry
    // Optional overrides for this specific menu placement
    label?: string;
    icon?: React.ReactNode | string;
    disabled?: boolean;
}

export interface SeparatorMenuItem extends BaseMenuItem {
    type: 'separator';
}

export interface SubmenuMenuItem extends BaseMenuItem {
    type: 'submenu';
    label: string;
    icon?: React.ReactNode | string;
    items: MenuItem[] | ((context: CommandContext) => MenuItem[]);
}

export interface CustomActionMenuItem extends BaseMenuItem {
    type: 'custom_action';
    label: string;
    icon?: React.ReactNode | string;
    shortcut?: string;
    disabled?: boolean;
    onClick?: (context: CommandContext) => void;
}

export type MenuItem = ActionMenuItem | CustomActionMenuItem | SeparatorMenuItem | SubmenuMenuItem;
