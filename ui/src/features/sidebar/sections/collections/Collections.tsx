import React, { useState } from "react";
import styles from "../../common/sidebarShared.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath } from "../../../../ipc/commands";
import type { DirectoryEntry } from "../../../../ipc/types";
import { isSamePath } from "../../../../utils/pathUtils";
import { getOtherPanelId } from "../../../../store/types";
import { AddCollectionsModal } from "../../../../ui/modals/AddCollectionsModal";
import { SidebarTreeNode } from "../../common/SidebarTreeNode";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import PurpleCircleIcon from "/assets/outlined-icons/new-icons/circle-fill-purple.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import { getCollectionIcon } from "../../../../ui/modals/collectionIcons";
import PencilIcon from "/assets/outlined-icons/new-icons/pen.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";



import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../../store/types";

export const Collections: React.FC = () => {
    const {
        panels,
        activePanel,
        addTab,
        collections,
        loadDirectoryForTree,
        togglePathExpanded,
        directoryTree,
        expandedPaths,
        collapseOther,
        collapseBranch,
        removeFromCollections,
        showContextMenu
    } = useAppStore(
        useShallow((s: AppState) => ({
            panels: s.panels,
            activePanel: s.activePanel,
            addTab: s.addTab,
            collections: s.collections,
            loadDirectoryForTree: s.loadDirectoryForTree,
            togglePathExpanded: s.togglePathExpanded,
            directoryTree: s.directoryTree,
            expandedPaths: s.expandedPaths,
            collapseOther: s.collapseOther,
            collapseBranch: s.collapseBranch,
            removeFromCollections: s.removeFromCollections,
            showContextMenu: s.showContextMenu
        }))
    );

    const [isCollapsed, setIsCollapsed] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ id: string; label: string; paths: string[]; icon?: string; color?: string } | undefined>(undefined);


    const handleClick = async (item: { id: string; paths: string[] }, event: React.MouseEvent) => {
        const vfsPath = `vfs://collection/${item.id}`;
        const targetPath = item.paths.length === 1 ? item.paths[0] : vfsPath;

        const state = useAppStore.getState();
        let panelId = state.layout[0];
        
        if (event.ctrlKey) {
            if (state.layout.length >= 2) {
                panelId = state.layout[1];
            } else {
                state.splitPanel(panelId);
                panelId = useAppStore.getState().layout[1];
            }
        }
        
        const panel = useAppStore.getState().panels[panelId];

        if (!event.ctrlKey && panel && isSamePath(panel.path, targetPath)) {
            useAppStore.getState().closeTab(panelId, panel.activeTabIndex);
            return;
        }

        if (!panel || panel.tabs.length === 0) {
            addTab(panelId, targetPath);
        }

        const pUpdated = useAppStore.getState().panels[panelId];
        await setPanelPath(panelId, targetPath, pUpdated?.sortKey || "type", pUpdated?.sortDir || "asc");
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
                    <PurpleCircleIcon />
                    <span>Collections</span>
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
                        {collections.map((item) => {
                            const vfsPath = `vfs://collection/${item.id}`;
                            // Use directly the path if there's only one, otherwise use VFS
                            const targetPath = item.paths.length === 1 ? item.paths[0] : vfsPath;

                            const children = directoryTree[targetPath];
                            const isActive = Object.values(panels).some(p => isSamePath(p.path, targetPath));

                            const canExpand = item.is_dir && item.has_subdirs;

                            return (
                                <li key={item.id} className={styles.sidebarSectionItemWrapper}>
                                    <div
                                        className={`${styles.sidebarSectionItem} ${isActive ? styles.active : ""
                                            }`}
                                        onClick={(e) => {
                                            handleClick(item, e);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                handleClick(item, e as any);
                                            } else if (e.key === " " && canExpand) {
                                                e.preventDefault();
                                                handleExpand(targetPath);
                                            }
                                        }}
                                        onContextMenu={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            const vfsPath = `vfs://collection/${item.id}`;
                                            const targetPath = item.paths.length === 1 ? item.paths[0] : vfsPath;

                                            showContextMenu(e.clientX, e.clientY, [
                                                {
                                                    type: "custom_action",
                                                    id: "openCollection",
                                                    label: "Open",
                                                    onClick: () => handleClick(item, { ctrlKey: false } as any)
                                                },
                                                {
                                                    type: "custom_action",
                                                    id: "openInNewTab",
                                                    label: "Open in New Tab",
                                                    onClick: () => {
                                                        addTab(activePanel, targetPath);
                                                        const p = panels[activePanel];
                                                        setPanelPath(activePanel, targetPath, p?.sortKey || "name", p?.sortDir || "asc");
                                                    }
                                                },
                                                {
                                                    type: "custom_action",
                                                    id: "openInOtherPanel",
                                                    label: "Open in Other Panel",
                                                    onClick: () => {
                                                        const state = useAppStore.getState();
                                                        let otherPanelId = getOtherPanelId(state, activePanel);
                                                        
                                                        if (otherPanelId === activePanel && state.layout.length < 2) {
                                                            state.splitPanel(activePanel);
                                                            otherPanelId = useAppStore.getState().layout[1];
                                                        }
                                                        
                                                        state.addTab(otherPanelId, targetPath);
                                                        const p = useAppStore.getState().panels[otherPanelId];
                                                        setPanelPath(otherPanelId, targetPath, p?.sortKey || "name", p?.sortDir || "asc");
                                                    }
                                                },
                                                { type: "separator", id: "sep1" },
                                                {
                                                    type: "custom_action",
                                                    id: "editCollection",
                                                    label: "Edit Collection",
                                                    icon: <PencilIcon className="fillIcon" />,
                                                    onClick: () => {
                                                        const c = collections.find(x => x.id === item.id);
                                                        if (c) {
                                                            setEditData({
                                                                id: c.id,
                                                                label: c.label,
                                                                paths: c.paths,
                                                                icon: c.icon,
                                                                color: c.color
                                                            });
                                                            setModalOpen(true);
                                                        }
                                                    }
                                                },
                                                {
                                                    type: "custom_action",
                                                    id: "deleteCollection",
                                                    label: "Delete",
                                                    icon: <TrashIcon className="fillIcon" />,
                                                    onClick: () => removeFromCollections(item.id)
                                                }
                                            ], { panelId: activePanel, target: null, selection: [] });
                                        }}
                                        onAuxClick={async (e) => {
                                            if (e.button === 1) { // Middle click
                                                e.stopPropagation();
                                                e.preventDefault();
                                                const state = useAppStore.getState();
                                                let targetPanel = state.layout[0];
                                                
                                                if (e.ctrlKey) {
                                                    if (state.layout.length >= 2) {
                                                        targetPanel = state.layout[1];
                                                    } else {
                                                        state.splitPanel(targetPanel);
                                                        targetPanel = useAppStore.getState().layout[1];
                                                    }
                                                }
                                                addTab(targetPanel, targetPath);
                                                const targetPanelObj = useAppStore.getState().panels[targetPanel];
                                                await setPanelPath(targetPanel, targetPath, targetPanelObj?.sortKey || "type", targetPanelObj?.sortDir || "asc");
                                            }
                                        }}
                                        onMouseDown={(e) => {
                                            if (e.button === 1) e.preventDefault();
                                        }}
                                        tabIndex={0}
                                        role="button"
                                        aria-expanded={canExpand ? !!expandedPaths[targetPath] : undefined}
                                    >
                                        {canExpand && (
                                            <CaretIcon
                                                className={`${styles.sidebarSectionItemIconArrow} ${expandedPaths[targetPath]
                                                    ? styles.arrowDown
                                                    : ""
                                                    }`}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleExpand(targetPath);
                                                }}
                                            />
                                        )}

                                        {item.icon && (() => {
                                            const iconData = getCollectionIcon(item.icon);
                                            if (iconData) {
                                                const IconComp = iconData.Component;
                                                return <IconComp
                                                    className={styles.sidebarSectionItemIcon}
                                                    style={{ color: item.color || "currentColor", fill: item.color || "currentColor" }}
                                                />;
                                            }
                                            return (
                                                <div
                                                    className={styles.sidebarSectionItemIcon}
                                                    style={{
                                                        backgroundColor: item.color || "currentColor",
                                                        WebkitMaskImage: `url(${item.icon})`,
                                                        maskImage: `url(${item.icon})`,
                                                        WebkitMaskRepeat: "no-repeat",
                                                        maskRepeat: "no-repeat",
                                                        WebkitMaskSize: "contain",
                                                        maskSize: "contain",
                                                        width: "18px",
                                                        height: "18px",
                                                    }}
                                                />
                                            );
                                        })()}

                                        <span className={styles.sidebarSectionItemLabel}>
                                            {item.label}
                                        </span>

                                        {getDirLabel(targetPath) && (
                                            <span className={styles.selectionLabel}>
                                                {getDirLabel(targetPath)}
                                            </span>
                                        )}
                                    </div>

                                    {expandedPaths[targetPath] &&
                                        canExpand &&
                                        children && (
                                            <div className={styles.expandedContent}>
                                                <ul className={styles.childList}>
                                                    {children.filter((x) => x.is_dir).map((entry) => (
                                                        <SidebarTreeNode
                                                            key={entry.path}
                                                            entry={entry}
                                                            onItemClick={async (path, e) => {
                                                                const state = useAppStore.getState();
                                                                let panelId = state.layout[0];
                                                                
                                                                if (e.ctrlKey) {
                                                                    if (state.layout.length >= 2) {
                                                                        panelId = state.layout[1];
                                                                    } else {
                                                                        state.splitPanel(panelId);
                                                                        panelId = useAppStore.getState().layout[1];
                                                                    }
                                                                }
                                                                const panel = useAppStore.getState().panels[panelId];

                                                                if (!e.ctrlKey && panel && isSamePath(panel.path, path)) {
                                                                    useAppStore.getState().closeTab(panelId, panel.activeTabIndex);
                                                                    return;
                                                                }

                                                                if (!panel || panel.tabs.length === 0) {
                                                                    addTab(panelId, path);
                                                                }
                                                                
                                                                const pUpdated = useAppStore.getState().panels[panelId];
                                                                await setPanelPath(panelId, path, pUpdated?.sortKey || "type", pUpdated?.sortDir || "asc");
                                                            }}
                                                        />
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                </li>
                            );
                        })}
                    </ul>

                    {collections.length < 10 && (
                        <div className={styles.sidebarAddItemContainer}>
                            <button
                                type="button"
                                className={styles.sidebarAddItemButton}
                                onClick={() => {
                                    setEditData(undefined);
                                    setModalOpen(true);
                                }}
                            >
                                <PlusIcon />
                                <span>Add item</span>
                            </button>
                        </div>
                    )}

                    <AddCollectionsModal
                        open={modalOpen}
                        onClose={() => setModalOpen(false)}
                        initialData={editData}
                    />

                </div>
            </div>
        </div>
    );
};