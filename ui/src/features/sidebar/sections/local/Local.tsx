import React, { useState } from "react";
import styles from "../../common/sidebarShared.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../../store/types";
import { setPanelPath } from "../../../../ipc/commands";
import type { DirectoryEntry } from "../../../../ipc/types";
import { isSamePath } from "../../../../utils/pathUtils";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import OrangeCircleIcon from "/assets/outlined-icons/new-icons/circle-fill-orange.svg?react";
import HardDriveIcon from "/assets/outlined-icons/new-icons/hard-drive-fill.svg?react";
import UsbIcon from "/assets/outlined-icons/new-icons/usb-fill.svg?react";
import DatabaseIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";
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
        leftPanel,
        rightPanel,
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
            leftPanel: s.leftPanel,
            rightPanel: s.rightPanel,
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
        const panelId = event.ctrlKey ? "right" : "left";
        const panel = panelId === "left" ? leftPanel : rightPanel;

        if (isSamePath(panel.path, path)) {
            useAppStore.getState().closeTab(panelId, panel.activeTabIndex);
            return;
        }

        // If panel has no tabs (e.g. right panel is closed), create one first
        if (panel.tabs.length === 0) {
            addTab(panelId, path);
        }

        await setPanelPath(panelId, path, panel.sortKey, panel.sortDir);
    };

    const getDiskLabel = (mount: string) => {
        const labels: string[] = [];
        if (isSamePath(leftPanel.path, mount)) labels.push("1");
        if (isSamePath(rightPanel.path, mount)) labels.push("2");
        return labels.length > 0 ? labels.join(", ") : null;
    };

    const getDirLabel = (path: string) => {
        const labels: string[] = [];
        if (isSamePath(leftPanel.path, path)) labels.push("1");
        if (isSamePath(rightPanel.path, path)) labels.push("2");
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
                                isActive={isSamePath(leftPanel.path, d.mount_point) || isSamePath(rightPanel.path, d.mount_point)}
                                isExpanded={!!expandedPaths[d.mount_point]}
                                onExpand={handleExpand}
                                onClick={handleClick}
                                selectionLabel={getDiskLabel(d.mount_point)}
                                children={directoryTree[d.mount_point]}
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
                                isActive={isSamePath(leftPanel.path, d.mount_point) || isSamePath(rightPanel.path, d.mount_point)}
                                isExpanded={!!expandedPaths[d.mount_point]}
                                onExpand={handleExpand}
                                onClick={handleClick}
                                selectionLabel={getDiskLabel(d.mount_point)}
                                children={directoryTree[d.mount_point]}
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
                                    isActive={isSamePath(leftPanel.path, path) || isSamePath(rightPanel.path, path)}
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
                                        ], { panelId: "left", target: null, selection: [] });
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
