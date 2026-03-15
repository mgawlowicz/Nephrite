import React, { useState } from "react";
import styles from "../../common/sidebarShared.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../../store/types";
import { setPanelPath, handleRevealInExplorer, openTerminal } from "../../../../ipc/commands";
import type { DirectoryEntry } from "../../../../ipc/types";
import { isSamePath } from "../../../../utils/pathUtils";
import { getOtherPanelId } from "../../../../store/types";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import OrangeCircleIcon from "/assets/outlined-icons/new-icons/circle-fill-orange.svg?react";
import HardDriveIcon from "/assets/outlined-icons/new-icons/hard-drive-fill.svg?react";
import UsbIcon from "/assets/outlined-icons/new-icons/usb-fill.svg?react";
import DatabaseIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";
import InfoIcon from "/assets/outlined-icons/new-icons/info.svg?react";
import { AddRemoteModal } from "../../../../ui/modals/AddRemoteModal";
import { ConfirmModal } from "../../../../ui/modals/ConfirmModal";
import { SidebarTreeNode } from "../../common/SidebarTreeNode";
import { DiskItem } from "./components/DiskItem";



export const Local: React.FC = () => {
    const [remoteModalOpen, setRemoteModalOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);

    const {
        disks,
        connections,
        removeConnection,
        panels,
        activePanel,
        addTab,
        loadDirectoryForTree,
        togglePathExpanded,
        directoryTree,
        expandedPaths,
        collapseOther,
        collapseBranch,
        showContextMenu,
        closeTab
    } = useAppStore(
        useShallow((s: AppState) => ({
            disks: s.disks,
            connections: s.connections,
            removeConnection: s.removeConnection,
            panels: s.panels,
            activePanel: s.activePanel,
            addTab: s.addTab,
            loadDirectoryForTree: s.loadDirectoryForTree,
            togglePathExpanded: s.togglePathExpanded,
            directoryTree: s.directoryTree,
            expandedPaths: s.expandedPaths,
            collapseOther: s.collapseOther,
            collapseBranch: s.collapseBranch,
            showContextMenu: s.showContextMenu,
            closeTab: s.closeTab
        }))
    );

    const [confirmModalData, setConfirmModalData] = useState<{ open: boolean, id: string, name: string }>({ open: false, id: "", name: "" });

    const handleClick = async (path: string, event: React.MouseEvent) => {
        const state = useAppStore.getState();
        let panelId = state.layout[0];
        
        if (event.ctrlKey) {
            if (state.layout.length >= 2) {
                panelId = state.layout[1];
            } else {
                state.splitPanel(panelId);
                // After split, we need the new state to get layout[1]
                panelId = useAppStore.getState().layout[1];
            }
        }
        
        const panel = useAppStore.getState().panels[panelId];

        // Only close tab if it's a normal click (toggle behavior)
        if (!event.ctrlKey && panel && isSamePath(panel.path, path)) {
            useAppStore.getState().closeTab(panelId, panel.activeTabIndex);
            return;
        }

        // If panel has no tabs, create one. On splitPanel, a tab is inherited, but safety check remains.
        if (!panel || panel.tabs.length === 0) {
            addTab(panelId, path);
        }

        const pUpdated = useAppStore.getState().panels[panelId];
        await setPanelPath(panelId, path, pUpdated?.sortKey || "type", pUpdated?.sortDir || "asc");
    };

    const getDiskLabel = (mount: string) => {
        const labels: string[] = [];
        let index = 1;
        for (const panelId of Object.keys(panels)) {
            if (isSamePath(panels[panelId].path, mount)) labels.push(index.toString());
            index++;
        }
        return labels.length > 0 ? labels.join(", ") : null;
    };

    const getDirLabel = (path: string) => {
        const labels: string[] = [];
        let index = 1;
        for (const panelId of Object.keys(panels)) {
            if (isSamePath(panels[panelId].path, path)) labels.push(index.toString());
            index++;
        }
        return labels.length > 0 ? labels.join(", ") : null;
    };

    const handleExpand = async (path: string) => {
        const isExpanded = !!expandedPaths[path];
        const willExpand = !isExpanded;

        if (willExpand) {
            collapseOther(path);
            togglePathExpanded(path);
            await loadDirectoryForTree(path);
        } else {
            collapseBranch(path);
        }
    };



    return (
        <div className={styles.sidebarSection}>
            <div
                className={styles.sectionHeader}
                onClick={() => setIsCollapsed(!isCollapsed)}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setIsCollapsed(!isCollapsed);
                    }
                }}
                tabIndex={0}
                role="button"
                aria-expanded={!isCollapsed}
            >
                <div className={styles.label}>
                    <OrangeCircleIcon />
                    <span>Local</span>
                </div>
                <div className={styles.collapseButton}>
                    <CaretIcon
                        className={`${styles.collapseIcon} ${isCollapsed ? styles.collapsed : ""}`}
                    />
                </div>
            </div>

            <div className={`${styles.collapsibleWrapper} ${isCollapsed ? styles.collapsed : ""}`}>
                <div className={styles.collapsibleInner}>
                    <ul className={styles.sidebarSectionList}>
                        {/* Fixed Disks */}
                        {disks.filter(d => !d.removable).length > 0 && (
                            <div className={styles.subsectionLabel}>Fixed</div>
                        )}
                        {disks.filter(d => !d.removable).map((d) => (
                            <DiskItem
                                key={d.mount_point}
                                path={d.mount_point}
                                label={`Disk (${d.short_label})`}
                                Icon={HardDriveIcon}
                                isActive={Object.values(panels).some(p => isSamePath(p.path, d.mount_point))}
                                isExpanded={!!expandedPaths[d.mount_point]}
                                onExpand={handleExpand}
                                onClick={handleClick}
                                selectionLabel={getDiskLabel(d.mount_point)}
                                children={directoryTree[d.mount_point]}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    showContextMenu(e.clientX, e.clientY, [
                                        {
                                            type: "custom_action",
                                            id: "open",
                                            label: "Open",
                                            onClick: () => handleClick(d.mount_point, { ctrlKey: false } as any)
                                        },
                                        {
                                            type: "custom_action",
                                            id: "openInNewTab",
                                            label: "Open in New Tab",
                                            onClick: () => {
                                                const state = useAppStore.getState();
                                                state.addTab(activePanel, d.mount_point);
                                                const p = state.panels[activePanel];
                                                setPanelPath(activePanel, d.mount_point, p?.sortKey || "name", p?.sortDir || "asc");
                                            }
                                        },
                                        {
                                            type: "custom_action",
                                            id: "openInOtherPanel",
                                            label: "Open in Other Panel",
                                            onClick: () => {
                                                const state = useAppStore.getState();
                                                let otherPanel = getOtherPanelId(state, activePanel);
                                                
                                                if (otherPanel === activePanel && state.layout.length < 2) {
                                                    state.splitPanel(activePanel);
                                                    otherPanel = useAppStore.getState().layout[1];
                                                }
                                                
                                                state.addTab(otherPanel, d.mount_point);
                                                const p = useAppStore.getState().panels[otherPanel];
                                                setPanelPath(otherPanel, d.mount_point, p?.sortKey || "name", p?.sortDir || "asc");
                                            }
                                        },
                                        { type: "separator", id: "sep1" },
                                        {
                                            type: "custom_action",
                                            id: "revealInExplorer",
                                            label: "Reveal in Explorer",
                                            onClick: () => handleRevealInExplorer(d.mount_point)
                                        },
                                        {
                                            type: "custom_action",
                                            id: "openTerminal",
                                            label: "Open in Terminal",
                                            onClick: () => openTerminal(d.mount_point)
                                        },
                                        {
                                            type: "custom_action",
                                            id: "copyPath",
                                            label: "Copy path",
                                            onClick: () => {
                                                navigator.clipboard.writeText(d.mount_point);
                                                useAppStore.getState().addToast("Path copied to clipboard", "success");
                                            }
                                        },
                                        { type: "separator", id: "sep2" },
                                        {
                                            type: "custom_action",
                                            id: "properties",
                                            label: "Properties",
                                            onClick: () => useAppStore.getState().setDetailsModal(d)
                                        }
                                    ], { panelId: activePanel, target: null, selection: [] });
                                }}
                            />
                        ))}

                        {/* Removable Disks */}
                        {disks.filter(d => d.removable).length > 0 && (
                            <div className={styles.subsectionLabel}>Removable</div>
                        )}
                        {disks.filter(d => d.removable).map((d) => (
                            <DiskItem
                                key={d.mount_point}
                                path={d.mount_point}
                                label={`USB (${d.short_label})`}
                                Icon={UsbIcon}
                                isActive={Object.values(panels).some(p => isSamePath(p.path, d.mount_point))}
                                isExpanded={!!expandedPaths[d.mount_point]}
                                onExpand={handleExpand}
                                onClick={handleClick}
                                selectionLabel={getDiskLabel(d.mount_point)}
                                children={directoryTree[d.mount_point]}
                                onContextMenu={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    showContextMenu(e.clientX, e.clientY, [
                                        {
                                            type: "custom_action",
                                            id: "open",
                                            label: "Open",
                                            onClick: () => handleClick(d.mount_point, { ctrlKey: false } as any)
                                        },
                                        {
                                            type: "custom_action",
                                            id: "openInNewTab",
                                            label: "Open in New Tab",
                                            onClick: () => {
                                                const state = useAppStore.getState();
                                                state.addTab(activePanel, d.mount_point);
                                                const p = state.panels[activePanel];
                                                setPanelPath(activePanel, d.mount_point, p?.sortKey || "name", p?.sortDir || "asc");
                                            }
                                        },
                                        {
                                            type: "custom_action",
                                            id: "openInOtherPanel",
                                            label: "Open in Other Panel",
                                            onClick: () => {
                                                const state = useAppStore.getState();
                                                let otherPanel = getOtherPanelId(state, activePanel);
                                                
                                                if (otherPanel === activePanel && state.layout.length < 2) {
                                                    state.splitPanel(activePanel);
                                                    otherPanel = useAppStore.getState().layout[1];
                                                }
                                                
                                                state.addTab(otherPanel, d.mount_point);
                                                const p = useAppStore.getState().panels[otherPanel];
                                                setPanelPath(otherPanel, d.mount_point, p?.sortKey || "name", p?.sortDir || "asc");
                                            }
                                        },
                                        { type: "separator", id: "sep1" },
                                        {
                                            type: "custom_action",
                                            id: "revealInExplorer",
                                            label: "Reveal in Explorer",
                                            onClick: () => handleRevealInExplorer(d.mount_point)
                                        },
                                        {
                                            type: "custom_action",
                                            id: "openTerminal",
                                            label: "Open in Terminal",
                                            onClick: () => openTerminal(d.mount_point)
                                        },
                                        {
                                            type: "custom_action",
                                            id: "copyPath",
                                            label: "Copy path",
                                            onClick: () => {
                                                navigator.clipboard.writeText(d.mount_point);
                                                useAppStore.getState().addToast("Path copied to clipboard", "success");
                                            }
                                        },
                                        { type: "separator", id: "sep2" },
                                        {
                                            type: "custom_action",
                                            id: "properties",
                                            label: "Properties",
                                            onClick: () => useAppStore.getState().setDetailsModal(d)
                                        }
                                    ], { panelId: activePanel, target: null, selection: [] });
                                }}
                            />
                        ))}

                        {/* Network Connections */}
                        <div className={styles.subsectionLabel}>Network</div>
                        {connections.map((conn) => {
                            const path = `ftp://${conn.id}/`;
                            return (
                                <DiskItem
                                    key={conn.id}
                                    path={path}
                                    label={`FTP: ${conn.label}`}
                                    Icon={DatabaseIcon}
                                    iconStyle={{ filter: "invert(63%) sepia(87%) saturate(2227%) hue-rotate(301deg) brightness(97%) contrast(92%)" }}
                                    isActive={Object.values(panels).some(p => isSamePath(p.path, path))}
                                    isExpanded={!!expandedPaths[path]}
                                    onExpand={handleExpand}
                                    onClick={handleClick}
                                    selectionLabel={getDiskLabel(path)}
                                    children={directoryTree[path]}
                                    onContextMenu={(e: React.MouseEvent) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        showContextMenu(e.clientX, e.clientY, [
                                            {
                                                type: "custom_action",
                                                id: "open",
                                                label: "Open",
                                                onClick: () => handleClick(path, { ctrlKey: false } as any)
                                            },
                                            {
                                                type: "custom_action",
                                                id: "openInNewTab",
                                                label: "Open in New Tab",
                                                onClick: () => {
                                                    const state = useAppStore.getState();
                                                    state.addTab(activePanel, path);
                                                    const p = state.panels[activePanel];
                                                    setPanelPath(activePanel, path, p?.sortKey || "name", p?.sortDir || "asc");
                                                }
                                            },
                                            {
                                                type: "custom_action",
                                                id: "openInOtherPanel",
                                                label: "Open in Other Panel",
                                                onClick: () => {
                                                    const state = useAppStore.getState();
                                                    let otherPanel = getOtherPanelId(state, activePanel);
                                                    
                                                    if (otherPanel === activePanel && state.layout.length < 2) {
                                                        state.splitPanel(activePanel);
                                                        otherPanel = useAppStore.getState().layout[1];
                                                    }
                                                    
                                                    state.addTab(otherPanel, path);
                                                    const p = useAppStore.getState().panels[otherPanel];
                                                    setPanelPath(otherPanel, path, p?.sortKey || "name", p?.sortDir || "asc");
                                                }
                                            },
                                            { type: "separator", id: "sep1" },
                                            {
                                                type: "custom_action",
                                                id: "copyAddress",
                                                label: "Copy address",
                                                onClick: () => {
                                                    navigator.clipboard.writeText(path);
                                                    useAppStore.getState().addToast("Address copied to clipboard", "success");
                                                }
                                            },
                                            { type: "separator", id: "sep2" },
                                            {
                                                type: "custom_action",
                                                id: "removeConnection",
                                                label: "Remove Connection",
                                                icon: <TrashIcon className="strokeIcon" />,
                                                onClick: () => {
                                                    setConfirmModalData({
                                                        open: true,
                                                        id: conn.id,
                                                        name: conn.label
                                                    });
                                                }
                                            }
                                        ], { panelId: activePanel, target: null, selection: [] });
                                    }}
                                />
                            );
                        })}

                        <li className={styles.sidebarSectionItemWrapper}>
                            <button
                                type="button"
                                className={styles.sidebarAddItemButton}
                                onClick={() => setRemoteModalOpen(true)}
                            >
                                <PlusIcon />
                                <span className={styles.sidebarSectionItemLabel}>
                                    Add remote disk
                                </span>
                            </button>
                        </li>
                    </ul>
                </div>
            </div>

            <AddRemoteModal
                open={remoteModalOpen}
                onClose={() => setRemoteModalOpen(false)}
            />



            <ConfirmModal
                open={confirmModalData.open}
                title="Remove Connection"
                message={`Are you sure you want to remove the connection "${confirmModalData.name}"? This action cannot be undone.`}
                confirmText="Remove"
                cancelText="Cancel"
                onConfirm={() => {
                    removeConnection(confirmModalData.id);
                    setConfirmModalData({ open: false, id: "", name: "" });
                }}
                onCancel={() => setConfirmModalData({ open: false, id: "", name: "" })}
            />
        </div>
    );
};
