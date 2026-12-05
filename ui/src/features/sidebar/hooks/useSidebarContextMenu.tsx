import React, { useCallback } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { NavigationOptions } from "../../../store/types";
import { setPanelPath, handleRevealInExplorer, openTerminal } from "../../../ipc/commands";
import { MenuItem } from "../../../commands/types";
import { DiskInfo, ConnectionProfile, DirectoryEntry } from "../../../ipc/types";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";
import PencilIcon from "/assets/outlined-icons/new-icons/pen.svg?react";

export const useSidebarContextMenu = (activePanelId: string) => {
    const showContextMenu = useAppStore(s => s.showContextMenu);
    const addTab = useAppStore(s => s.addTab);
    const splitPanel = useAppStore(s => s.splitPanel);
    const setDetailsModal = useAppStore(s => s.setDetailsModal);
    const addToast = useAppStore(s => s.addToast);

    const handleNavigate = useCallback(async (path: string, options?: NavigationOptions) => {
        const state = useAppStore.getState();
        let targetPanelId = activePanelId;
        const isMeta = !!options?.isMeta;

        if (isMeta) {
            if (state.layout.length >= 2) {
                targetPanelId = state.layout[1];
            } else {
                splitPanel(activePanelId);
                targetPanelId = useAppStore.getState().layout[1];
            }
        }

        const panel = useAppStore.getState().panels[targetPanelId];
        // Always add tab if meta (opening in specific/other panel) or if target is empty
        if (isMeta || panel.tabs.length === 0) {
            addTab(targetPanelId, path);
        }

        const pUpdated = useAppStore.getState().panels[targetPanelId];
        await setPanelPath(targetPanelId, path, pUpdated.sortKey ?? "type", pUpdated.sortDir ?? "asc");
    }, [activePanelId, addTab, splitPanel]);

    const showDiskMenu = useCallback((e: React.MouseEvent, disk: DiskInfo | { mount_point: string }) => {
        e.preventDefault();
        e.stopPropagation();

        const path = disk.mount_point;

        const items: MenuItem[] = [
            {
                type: "custom_action",
                id: "open",
                label: "Open",
                onClick: () => { void handleNavigate(path); }
            },
            {
                type: "custom_action",
                id: "openInNewTab",
                label: "Open in New Tab",
                onClick: () => { void handleNavigate(path, { isMeta: true }); }
            },
            { type: "separator", id: "sep1" },
            {
                type: "custom_action",
                id: "revealInExplorer",
                label: "Reveal in Explorer",
                onClick: () => { void handleRevealInExplorer(path); }
            },
            {
                type: "custom_action",
                id: "openTerminal",
                label: "Open in Terminal",
                onClick: () => { void openTerminal(path); }
            },
            {
                type: "custom_action",
                id: "copyPath",
                label: "Copy path",
                onClick: () => {
                    void navigator.clipboard.writeText(path);
                    addToast("Path copied to clipboard", "success");
                }
            },
            { type: "separator", id: "sep2" },
            {
                type: "custom_action",
                id: "properties",
                label: "Properties",
                onClick: () => { setDetailsModal(disk as DiskInfo); }
            }
        ];

        showContextMenu(e.clientX, e.clientY, items, { panelId: activePanelId, target: null, selection: [] });
    }, [activePanelId, handleNavigate, showContextMenu, addToast, setDetailsModal]);

    const showConnectionMenu = useCallback((e: React.MouseEvent, conn: ConnectionProfile, onRemove: (id: string, name: string) => void) => {
        e.preventDefault();
        e.stopPropagation();

        const path = `ftp://${conn.id}/`;

        const items: MenuItem[] = [
            {
                type: "custom_action",
                id: "open",
                label: "Open",
                onClick: () => { void handleNavigate(path); }
            },
            {
                type: "custom_action",
                id: "openInNewTab",
                label: "Open in New Tab",
                onClick: () => { void handleNavigate(path, { isMeta: true }); }
            },
            { type: "separator", id: "sep1" },
            {
                type: "custom_action",
                id: "copyAddress",
                label: "Copy address",
                onClick: () => {
                    void navigator.clipboard.writeText(path);
                    addToast("Address copied to clipboard", "success");
                }
            },
            {
                type: "custom_action",
                id: "copyPath",
                label: "Copy path",
                onClick: () => {
                    void navigator.clipboard.writeText(path);
                    addToast("Path copied to clipboard", "success");
                }
            },
            { type: "separator", id: "sep2" },
            {
                type: "custom_action",
                id: "removeConnection",
                label: "Remove Connection",
                icon: <TrashIcon className="strokeIcon" />,
                onClick: () => { onRemove(conn.id, conn.label); }
            }
        ];

        showContextMenu(e.clientX, e.clientY, items, { panelId: activePanelId, target: null, selection: [] });
    }, [activePanelId, handleNavigate, showContextMenu, addToast]);

    const showDirectoryMenu = useCallback((e: React.MouseEvent, entry: DirectoryEntry | { path: string, name: string }) => {
        e.preventDefault();
        e.stopPropagation();

        const path = entry.path;

        const items: MenuItem[] = [
            {
                type: "custom_action",
                id: "open",
                label: "Open",
                onClick: () => { void handleNavigate(path); }
            },
            {
                type: "custom_action",
                id: "openInNewTab",
                label: "Open in New Tab",
                onClick: () => { void handleNavigate(path, { isMeta: true }); }
            },
            { type: "separator", id: "sep1" },
            {
                type: "custom_action",
                id: "revealInExplorer",
                label: "Reveal in Explorer",
                onClick: () => { void handleRevealInExplorer(path); }
            },
            {
                type: "custom_action",
                id: "openTerminal",
                label: "Open in Terminal",
                onClick: () => { void openTerminal(path); }
            },
            {
                type: "custom_action",
                id: "copyPath",
                label: "Copy path",
                onClick: () => {
                    void navigator.clipboard.writeText(path);
                    addToast("Path copied to clipboard", "success");
                }
            },
            { type: "separator", id: "sep2" },
            {
                type: "custom_action",
                id: "properties",
                label: "Properties",
                onClick: () => { setDetailsModal(entry as DirectoryEntry); }
            }
        ];

        showContextMenu(e.clientX, e.clientY, items, { panelId: activePanelId, target: null, selection: [] });
    }, [activePanelId, handleNavigate, showContextMenu, addToast, setDetailsModal]);

    const showCollectionMenu = useCallback((
        e: React.MouseEvent, 
        item: { id: string, label: string, paths: string[], color?: string, icon?: string, is_dir?: boolean },
        onEdit: () => void,
        onDelete: () => void
    ) => {
        e.preventDefault();
        e.stopPropagation();

        const vfsPath = `vfs://collection/${item.id}`;
        const targetPath = item.paths.length === 1 && item.is_dir !== false ? item.paths[0] : vfsPath;

        const items: MenuItem[] = [
            {
                type: "custom_action",
                id: "open",
                label: "Open",
                onClick: () => { void handleNavigate(targetPath); }
            },
            {
                type: "custom_action",
                id: "openInNewTab",
                label: "Open in New Tab",
                onClick: () => { void handleNavigate(targetPath, { isMeta: true }); }
            },
            { type: "separator", id: "sep1" },
            {
                type: "custom_action",
                id: "editCollection",
                label: "Edit Collection",
                icon: <PencilIcon className="fillIcon" />,
                onClick: onEdit
            },
            {
                type: "custom_action",
                id: "deleteCollection",
                label: "Delete",
                icon: <TrashIcon className="fillIcon" />,
                onClick: onDelete
            }
        ];

        showContextMenu(e.clientX, e.clientY, items, { panelId: activePanelId, target: null, selection: [] });
    }, [activePanelId, handleNavigate, showContextMenu]);

    return {
        handleNavigate,
        showDiskMenu,
        showConnectionMenu,
        showDirectoryMenu,
        showCollectionMenu
    };
};
