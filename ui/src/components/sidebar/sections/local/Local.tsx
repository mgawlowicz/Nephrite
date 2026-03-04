import React, { useState } from "react";
import styles from "./local.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath } from "../../../../ipc/commands";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import { AddRemoteModal } from "./AddRemoteModal";
import { useContextMenu } from "../../../../hooks/useContextMenu";
import { GenericContextMenu } from "../../../common/ContextMenu/GenericContextMenu";
import { ConfirmModal } from "../../../common/ConfirmModal/ConfirmModal";

interface DirectoryEntry {
    name: string;
    name_no_ext: string;
    ext: string;
    path: string;
    is_dir: boolean;
    size: number;
    modified: number;
    restricted: boolean;
    has_subdirs: boolean;
}

export const Local: React.FC = () => {
    const [remoteModalOpen, setRemoteModalOpen] = useState(false);

    const disks = useAppStore((state) => state.disks);
    const connections = useAppStore((state) => state.connections);
    const removeConnection = useAppStore((state) => state.removeConnection);
    const { leftPanel, rightPanel, activePanel, addTab } = useAppStore();

    // store actions
    const loadDirectoryForTree = useAppStore((s) => s.loadDirectoryForTree);
    const togglePathExpanded = useAppStore((s) => s.togglePathExpanded);
    const directoryTree = useAppStore((s) => s.directoryTree);
    const expandedPaths = useAppStore((s) => s.expandedPaths);
    const collapseOther = useAppStore((s) => s.collapseOther);
    const collapseBranch = useAppStore((s) => s.collapseBranch);

    const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu<any>();
    const [confirmModalData, setConfirmModalData] = useState<{ open: boolean, id: string, name: string }>({ open: false, id: "", name: "" });

    const handleClick = async (path: string, event: React.MouseEvent) => {
        const panelId = event.ctrlKey ? "right" : "left";
        const panel = panelId === "left" ? leftPanel : rightPanel;

        if (panel.path === path) {
            useAppStore.getState().setPanel(panelId, {
                ...panel,
                path: "",
                entries: [],
            });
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
        if (leftPanel.path === mount) labels.push("1");
        if (rightPanel.path === mount) labels.push("2");
        return labels.length > 0 ? labels.join(", ") : null;
    };

    const getDirLabel = (path: string) => {
        const labels: string[] = [];
        if (leftPanel.path === path) labels.push("1");
        if (rightPanel.path === path) labels.push("2");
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

    const renderNode = (entry: DirectoryEntry, depth = 0) => {
        const isExpanded = expandedPaths[entry.path];
        const children = directoryTree[entry.path];
        const canExpand = entry.is_dir && entry.has_subdirs;

        const isActive =
            leftPanel.path === entry.path || rightPanel.path === entry.path;

        const marginLeft = 32 + depth * 24;

        return (
            <li key={entry.path}>
                <div
                    className={`${styles.childItemRow} ${isActive ? styles.active : ""
                        }`}
                    style={{ marginLeft }}
                    onClick={(e) => {
                        e.stopPropagation();
                        handleClick(entry.path, e);
                    }}
                    onAuxClick={async (e) => {
                        if (e.button === 1) { // Middle click
                            e.stopPropagation();
                            e.preventDefault();
                            const targetPanel = e.ctrlKey ? (activePanel === "left" ? "right" : "left") : activePanel;
                            addTab(targetPanel, entry.path);
                            const targetPanelObj = targetPanel === "left" ? leftPanel : rightPanel;
                            await setPanelPath(targetPanel, entry.path, targetPanelObj.sortKey, targetPanelObj.sortDir);
                        }
                    }}
                    onMouseDown={(e) => {
                        if (e.button === 1) e.preventDefault();
                    }}
                >
                    {canExpand && (
                        <span
                            className={styles.arrowContainer}
                            onClick={(e) => {
                                e.stopPropagation();
                                handleExpand(entry.path);
                            }}
                        >
                            <img
                                src="/assets/outlined-icons/new-icons/caret-right-fill.svg"
                                className={`${styles.arrowIcon} ${isExpanded ? styles.arrowDown : ""
                                    }`}
                            />
                        </span>
                    )}

                    <FolderIcon
                        className={`${styles.folderIcon} ${entry.restricted
                            ? styles.folderIconRestricted
                            : ""
                            }`}
                    />

                    <span className={styles.folderName} title={entry.name}>
                        {entry.name}
                    </span>

                    {getDirLabel(entry.path) && (
                        <span className={styles.selectionLabel}>
                            {getDirLabel(entry.path)}
                        </span>
                    )}
                </div>

                {isExpanded && canExpand && children && (
                    <ul
                        className={styles.childList}
                        style={{ "--depth": depth } as any}
                    >
                        {children
                            .filter((c) => c.is_dir)
                            .map((c) => renderNode(c, depth + 1))}
                    </ul>
                )}
            </li>
        );
    };

    return (
        <div className={styles.sidebarSection}>
            <div className={styles.label}>
                <img
                    src="/assets/outlined-icons/new-icons/circle-fill-orange.svg"
                />
                <span>Local</span>
            </div>

            <ul className={styles.sidebarSectionList}>
                {/* Fixed Disks */}
                {disks.filter(d => !d.removable).length > 0 && (
                    <div className={styles.subsectionLabel}>Fixed</div>
                )}
                {disks.filter(d => !d.removable).map((d) => {
                    const children = directoryTree[d.mount_point];
                    const isActive = leftPanel.path === d.mount_point || rightPanel.path === d.mount_point;
                    const canExpand = true;

                    return (
                        <li key={d.mount_point} className={styles.sidebarSectionItemWrapper}>
                            <div
                                className={`${styles.sidebarSectionItem} ${isActive ? styles.active : ""}`}
                                onClick={(e) => handleClick(d.mount_point, e)}
                            >
                                {canExpand && (
                                    <img
                                        src="/assets/outlined-icons/new-icons/caret-right-fill.svg"
                                        className={`${styles.sidebarSectionItemIconArrow} ${expandedPaths[d.mount_point] ? styles.arrowDown : ""}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleExpand(d.mount_point);
                                        }}
                                    />
                                )}
                                <img src="/assets/outlined-icons/new-icons/hard-drive-fill.svg" className={styles.sidebarSectionItemIcon} alt={d.short_label} />
                                <span className={styles.sidebarSectionItemLabel}>
                                    {`Disk (${d.short_label})`}
                                </span>
                                {getDiskLabel(d.mount_point) && (
                                    <span className={styles.selectionLabel}>
                                        {getDiskLabel(d.mount_point)}
                                    </span>
                                )}
                            </div>
                            {expandedPaths[d.mount_point] && children && (
                                <div className={styles.expandedContent}>
                                    <ul className={styles.childList}>
                                        {children.filter((x) => x.is_dir).map((entry) => renderNode(entry))}
                                    </ul>
                                </div>
                            )}
                        </li>
                    );
                })}

                {/* Removable Disks */}
                {disks.filter(d => d.removable).length > 0 && (
                    <div className={styles.subsectionLabel}>Removable</div>
                )}
                {disks.filter(d => d.removable).map((d) => {
                    const children = directoryTree[d.mount_point];
                    const isActive = leftPanel.path === d.mount_point || rightPanel.path === d.mount_point;
                    const canExpand = true;

                    return (
                        <li key={d.mount_point} className={styles.sidebarSectionItemWrapper}>
                            <div
                                className={`${styles.sidebarSectionItem} ${isActive ? styles.active : ""}`}
                                onClick={(e) => handleClick(d.mount_point, e)}
                            >
                                {canExpand && (
                                    <img
                                        src="/assets/outlined-icons/new-icons/caret-right-fill.svg"
                                        className={`${styles.sidebarSectionItemIconArrow} ${expandedPaths[d.mount_point] ? styles.arrowDown : ""}`}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleExpand(d.mount_point);
                                        }}
                                    />
                                )}
                                <img src="/assets/outlined-icons/new-icons/usb-fill.svg" className={styles.sidebarSectionItemIcon} alt={d.short_label} />
                                <span className={styles.sidebarSectionItemLabel}>
                                    {`USB (${d.short_label})`}
                                </span>
                                {getDiskLabel(d.mount_point) && (
                                    <span className={styles.selectionLabel}>
                                        {getDiskLabel(d.mount_point)}
                                    </span>
                                )}
                            </div>
                            {expandedPaths[d.mount_point] && children && (
                                <div className={styles.expandedContent}>
                                    <ul className={styles.childList}>
                                        {children.filter((x) => x.is_dir).map((entry) => renderNode(entry))}
                                    </ul>
                                </div>
                            )}
                        </li>
                    );
                })}

                {/* Network Connections */}
                <div className={styles.subsectionLabel}>Network</div>
                {connections.map((conn) => {
                    const path = `ftp://${conn.id}/`;
                    const isActive = leftPanel.path === path || rightPanel.path === path;
                    const children = directoryTree[path];

                    return (
                        <li key={conn.id} className={styles.sidebarSectionItemWrapper}>
                            <div
                                className={`${styles.sidebarSectionItem} ${isActive ? styles.active : ""}`}
                                onClick={(e) => handleClick(path, e)}
                                onContextMenu={(e) => handleContextMenu(e, conn)}
                            >
                                <img
                                    src="/assets/outlined-icons/new-icons/caret-right-fill.svg"
                                    className={`${styles.sidebarSectionItemIconArrow} ${expandedPaths[path] ? styles.arrowDown : ""}`}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleExpand(path);
                                    }}
                                />
                                <img
                                    src="/assets/outlined-icons/new-icons/collections-icons/database-fill.svg"
                                    className={styles.sidebarSectionItemIcon}
                                    style={{ filter: "invert(63%) sepia(87%) saturate(2227%) hue-rotate(301deg) brightness(97%) contrast(92%)" }}
                                    alt="FTP"
                                />
                                <span className={styles.sidebarSectionItemLabel}>
                                    {`FTP: ${conn.label}`}
                                </span>
                                {getDiskLabel(path) && (
                                    <span className={styles.selectionLabel}>
                                        {getDiskLabel(path)}
                                    </span>
                                )}
                            </div>
                            {expandedPaths[path] && children && (
                                <div className={styles.expandedContent}>
                                    <ul className={styles.childList}>
                                        {children.filter((x) => x.is_dir).map((entry) => renderNode(entry))}
                                    </ul>
                                </div>
                            )}
                        </li>
                    );
                })}

                <li className={styles.sidebarSectionItemWrapper}>
                    <div
                        className={styles.sidebarSectionItem}
                        onClick={() => setRemoteModalOpen(true)}
                    >
                        <img
                            src="/assets/outlined-icons/new-icons/plus.svg"
                            className={styles.sidebarSectionItemIcon}
                            style={{ width: 16, height: 16, padding: 2, boxSizing: 'border-box' }}
                            alt="Add"
                        />
                        <span className={styles.sidebarSectionItemLabel}>
                            Add remote disk
                        </span>
                    </div>
                </li>
            </ul>

            <AddRemoteModal
                open={remoteModalOpen}
                onClose={() => setRemoteModalOpen(false)}
            />

            {contextMenu && (
                <GenericContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    onClose={closeContextMenu}
                    config={{
                        groups: [
                            [
                                {
                                    label: "Remove Connection",
                                    icon: "/assets/outlined-icons/new-icons/cube.svg",
                                    onClick: () => {
                                        setConfirmModalData({
                                            open: true,
                                            id: contextMenu.item.id || "",
                                            name: contextMenu.item.label
                                        });
                                        closeContextMenu();
                                    }
                                }
                            ]
                        ]
                    }}
                />
            )}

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
