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
        removeFromCollections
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
            removeFromCollections: s.removeFromCollections
        }))
    );

    const [isCollapsed, setIsCollapsed] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ id: string; label: string; paths: string[]; icon?: string; color?: string } | undefined>(undefined);

    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, collectionId: string } | null>(null);
    const contextMenuRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (contextMenuRef.current && !contextMenuRef.current.contains(e.target as Node)) {
                setContextMenu(null);
            }
        };

        if (contextMenu) {
            document.addEventListener("mousedown", handleClickOutside);
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [contextMenu]);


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
                                            setContextMenu(null);
                                            handleClick(item, e);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                setContextMenu(null);
                                                handleClick(item, e as any);
                                            } else if (e.key === " " && canExpand) {
                                                e.preventDefault();
                                                handleExpand(targetPath);
                                            }
                                        }}
                                        onContextMenu={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setContextMenu({ x: e.clientX, y: e.clientY, collectionId: item.id });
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

                    {contextMenu && (
                        <div
                            ref={contextMenuRef}
                            style={{ position: "fixed", top: contextMenu.y, left: contextMenu.x, zIndex: 1000, background: "var(--panel-bg)", border: "1px solid var(--panel-border)", borderRadius: "6px", padding: "4px", boxShadow: "0 4px 6px rgba(0,0,0,0.3)", width: "160px" }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div
                                style={{ padding: "8px 12px", cursor: "pointer", fontSize: "13px", color: "var(--panel-text)", borderRadius: "4px" }}
                                onMouseEnter={(e) => e.currentTarget.style.background = "var(--panel-bg-hover)"}
                                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                                onClick={() => {
                                    const c = collections.find(x => x.id === contextMenu.collectionId);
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
                                    setContextMenu(null);
                                }}
                            >
                                Edit Collection
                            </div>
                            <div
                                style={{ padding: "8px 12px", cursor: "pointer", fontSize: "13px", color: "#f44336", borderRadius: "4px" }}
                                onMouseEnter={(e) => e.currentTarget.style.background = "var(--panel-bg-hover)"}
                                onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
                                onClick={() => {
                                    removeFromCollections(contextMenu.collectionId);
                                    setContextMenu(null);
                                }}
                            >
                                Delete
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};