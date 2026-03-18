import React, { useState, useCallback } from "react";
import styles from "../../common/sidebarShared.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../../store/types";
import { isSamePath } from "../../../../utils/pathUtils";
import OrangeCircleIcon from "/assets/outlined-icons/new-icons/circle-fill-orange.svg?react";
import { AddRemoteModal, ConfirmModal } from "../../../../ui";
import { FixedDisksSection } from "./FixedDisksSection";
import { RemovableDisksSection } from "./RemovableDisksSection";
import { NetworkConnectionsSection } from "./NetworkConnectionsSection";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import { DiskInfo, ConnectionProfile } from "../../../../ipc/types";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import { useSidebarContextMenu } from "../../hooks/useSidebarContextMenu";

export const Local: React.FC = () => {
    const [remoteModalOpen, setRemoteModalOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [confirmModalData, setConfirmModalData] = useState<{ open: boolean, id: string, name: string }>({ open: false, id: "", name: "" });

    const disks = useAppStore(s => s.disks);
    const connections = useAppStore(s => s.connections);
    const expandedPaths = useAppStore(s => s.expandedPaths);
    const activePanel = useAppStore(s => s.activePanel);
    
    const removeConnection = useAppStore(s => s.removeConnection);
    const togglePathExpanded = useAppStore(s => s.togglePathExpanded);
    const collapseOther = useAppStore(s => s.collapseOther);
    const collapseBranch = useAppStore(s => s.collapseBranch);

    const panelPaths = useAppStore(
        useShallow((s: AppState) => s.layout.map(id => s.panels[id]?.path))
    );

    const { handleNavigate, showDiskMenu, showConnectionMenu } = useSidebarContextMenu(activePanel);

    const handleClick = useCallback(async (path: string, options?: { isMeta?: boolean }) => {
        const isMeta = !!options?.isMeta;
        if (!isMeta) {
            const state = useAppStore.getState();
            // Default target is the first panel for sidebar clicks (unless Ctrl used)
            const panelId = state.layout[0];
            const panel = state.panels[panelId];
            if (panel && isSamePath(panel.path, path)) {
                state.closeTab(panelId, panel.activeTabIndex);
                return;
            }
        }
        await handleNavigate(path, options);
    }, [handleNavigate]);

    const handleDiskContextMenu = useCallback((e: React.MouseEvent, d: DiskInfo | { mount_point: string } | ConnectionProfile) => {
        if ('mount_point' in d) {
            showDiskMenu(e, d as DiskInfo);
        } else {
            showConnectionMenu(e, d as ConnectionProfile, (id, name) => {
                setConfirmModalData({ open: true, id, name });
            });
        }
    }, [showDiskMenu, showConnectionMenu]);

    const isPathActive = useCallback((path: string) => {
        return panelPaths.some(p => isSamePath(p, path));
    }, [panelPaths]);

    const getPathLabel = useCallback((path: string) => {
        const labels: string[] = [];
        panelPaths.forEach((p, index) => {
            if (isSamePath(p, path)) {
                labels.push((index + 1).toString());
            }
        });
        return labels.length > 0 ? labels.join(", ") : null;
    }, [panelPaths]);

    const handleExpand = useCallback(async (path: string) => {
        const isExpanded = !!expandedPaths[path];
        if (!isExpanded) {
            collapseOther(path);
            togglePathExpanded(path);
        } else {
            collapseBranch(path);
        }
    }, [expandedPaths, collapseOther, togglePathExpanded, collapseBranch]);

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
                        <FixedDisksSection
                            disks={disks}
                            expandedPaths={expandedPaths}
                            onExpand={handleExpand}
                            onClick={handleClick}
                            onContextMenu={handleDiskContextMenu}
                            isPathActive={isPathActive}
                            getPathLabel={getPathLabel}
                        />

                        <RemovableDisksSection
                            disks={disks}
                            expandedPaths={expandedPaths}
                            onExpand={handleExpand}
                            onClick={handleClick}
                            onContextMenu={handleDiskContextMenu}
                            isPathActive={isPathActive}
                            getPathLabel={getPathLabel}
                        />

                        <NetworkConnectionsSection
                            connections={connections}
                            expandedPaths={expandedPaths}
                            onExpand={handleExpand}
                            onClick={handleClick}
                            onContextMenu={handleDiskContextMenu}
                            isPathActive={isPathActive}
                            getPathLabel={getPathLabel}
                        />

                        <li className={styles.sidebarSectionItemWrapper}>
                            <button
                                type="button"
                                className={styles.sidebarAddItemButton}
                                onClick={() => setRemoteModalOpen(true)}
                            >
                                <PlusIcon style={{ color: "var(--accent)" }} />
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
