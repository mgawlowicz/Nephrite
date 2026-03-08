import React, { useState } from "react";
import styles from "../../common/sidebarShared.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath } from "../../../../ipc/commands";
import type { DirectoryEntry } from "../../../../ipc/types";
import { isSamePath } from "../../../../utils/pathUtils";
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
        leftPanel,
        rightPanel,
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
            leftPanel: s.leftPanel,
            rightPanel: s.rightPanel,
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

        // Jeśli kolekcja ma dokładnie jeden folder, używamy go bezpośrednio.
        // W przeciwnym razie używamy widoku wirtualnego vfs://
        const targetPath = item.paths.length === 1
            ? item.paths[0]
            : vfsPath;

        const panelId = event.ctrlKey ? "right" : "left";
        const panel = panelId === "left" ? leftPanel : rightPanel;

        if (isSamePath(panel.path, targetPath)) {
            useAppStore.getState().closeTab(panelId, panel.activeTabIndex);
            return;
        }

        // Jeśli w danym oknie nie ma otwartych tabów, to przy kliknięciu tworzymy nowy
        if (panel.tabs.length === 0) {
            addTab(panelId, targetPath);
        }

        await setPanelPath(panelId, targetPath, panel.sortKey, panel.sortDir);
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
                            const isActive = isSamePath(leftPanel.path, targetPath) || isSamePath(rightPanel.path, targetPath);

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
                                                        const p = activePanel === "left" ? leftPanel : rightPanel;
                                                        setPanelPath(activePanel, targetPath, p.sortKey, p.sortDir);
                                                    }
                                                },
                                                {
                                                    type: "custom_action",
                                                    id: "openInOtherPanel",
                                                    label: "Open in Other Panel",
                                                    onClick: () => {
                                                        const otherPanel = activePanel === "left" ? "right" : "left";
                                                        addTab(otherPanel, targetPath);
                                                        const p = otherPanel === "left" ? leftPanel : rightPanel;
                                                        setPanelPath(otherPanel, targetPath, p.sortKey, p.sortDir);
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
                                                const targetPanel = e.ctrlKey ? (activePanel === "left" ? "right" : "left") : activePanel;
                                                addTab(targetPanel, targetPath);
                                                const targetPanelObj = targetPanel === "left" ? leftPanel : rightPanel;
                                                await setPanelPath(targetPanel, targetPath, targetPanelObj.sortKey, targetPanelObj.sortDir);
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
                                                                const panelId = e.ctrlKey ? "right" : "left";
                                                                const panel = panelId === "left" ? leftPanel : rightPanel;

                                                                if (isSamePath(panel.path, path)) {
                                                                    useAppStore.getState().closeTab(panelId, panel.activeTabIndex);
                                                                    return;
                                                                }

                                                                if (panel.tabs.length === 0) {
                                                                    addTab(panelId, path);
                                                                }

                                                                await setPanelPath(panelId, path, panel.sortKey, panel.sortDir);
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