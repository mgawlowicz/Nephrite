import React, { useState, useCallback } from "react";
import styles from "../../common/sidebarShared.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { isSamePath } from "../../../../utils/pathUtils";
import { NavigationOptions, AppState, CollectionEntry, PanelState } from "../../../../store/types";

import { SidebarTreeNode } from "../../common/SidebarTreeNode";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import PurpleCircleIcon from "/assets/outlined-icons/new-icons/circle-fill-purple.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import { AddCollectionsModal, getCollectionIcon } from "../../../../ui";
import { useShallow } from "zustand/react/shallow";
import { useSidebarTree } from "../../hooks/useSidebarTree";
import { useSidebarContextMenu } from "../../hooks/useSidebarContextMenu";

interface CollectionItemProps {
    item: CollectionEntry;
    activePanel: string;
    panels: Record<string, PanelState>;
    expandedPaths: Record<string, boolean>;
    handleExpand: (path: string) => void;
    handleClick: (path: string, options?: NavigationOptions) => void;
    removeFromCollections: (id: string) => void;
    setEditData: (data: CollectionEntry | undefined) => void;
    setModalOpen: (open: boolean) => void;
}

const CollectionItem: React.FC<CollectionItemProps> = ({
    item,
    activePanel,
    panels,
    expandedPaths,
    handleExpand,
    handleClick,
    removeFromCollections,
    setEditData,
    setModalOpen
}) => {
    const vfsPath = `vfs://collection/${item.id}`;
    const targetPath = item.paths.length === 1 && item.is_dir ? item.paths[0] : vfsPath;
    const isExpanded = !!expandedPaths[targetPath];
    const canExpand = item.is_dir && item.has_subdirs;
    
    const { data: children } = useSidebarTree(targetPath, isExpanded && canExpand);
    const isActive = Object.values(panels).some(p => isSamePath(p.path, targetPath));

    const { showCollectionMenu, handleNavigate } = useSidebarContextMenu(activePanel);

    const getDirLabel = (path: string) => {
        const labels: string[] = [];
        let index = 1;
        for (const panelId of Object.keys(panels)) {
            if (isSamePath(panels[panelId].path, path)) labels.push(index.toString());
            index++;
        }
        return labels.length > 0 ? labels.join(", ") : null;
    };

    return (
        <li className={styles.sidebarSectionItemWrapper}>
            <div
                className={`${styles.sidebarSectionItem} ${isActive ? styles.active : ""}`}
                onClick={(e) => { handleClick(targetPath, { isMeta: e.ctrlKey || e.metaKey }); }}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        handleClick(targetPath);
                    } else if (e.key === " " && canExpand) {
                        e.preventDefault();
                        handleExpand(targetPath);
                    }
                }}
                onContextMenu={(e) => { showCollectionMenu(e, item, () => {
                    setEditData(item);
                    setModalOpen(true);
                }, () => { removeFromCollections(item.id); }); }}
                onAuxClick={async (e) => {
                    if (e.button === 1) { // Middle click
                        e.stopPropagation();
                        e.preventDefault();
                        await handleNavigate(targetPath, { isMeta: e.ctrlKey });
                    }
                }}
                onMouseDown={(e) => {
                    if (e.button === 1) e.preventDefault();
                }}
                tabIndex={0}
                role="button"
                aria-expanded={canExpand ? isExpanded : undefined}
            >
                {canExpand && (
                    <CaretIcon
                        className={`${styles.sidebarSectionItemIconArrow} ${isExpanded ? styles.arrowDown : ""}`}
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

            {isExpanded && canExpand && children && (
                <div className={styles.expandedContent}>
                    <ul className={styles.childList}>
                        {children.map((entry) => (
                            <SidebarTreeNode
                                key={entry.path}
                                entry={entry}
                                onItemClick={handleClick}
                            />
                        ))}
                    </ul>
                </div>
            )}
        </li>
    );
};

export const Collections: React.FC = () => {
    const {
        panels,
        activePanel,
        collections,
        expandedPaths,
        togglePathExpanded,
        collapseOther,
        collapseBranch,
        removeFromCollections,
    } = useAppStore(
        useShallow((s: AppState) => ({
            panels: s.panels,
            activePanel: s.activePanel,
            collections: s.collections,
            expandedPaths: s.expandedPaths,
            togglePathExpanded: s.togglePathExpanded,
            collapseOther: s.collapseOther,
            collapseBranch: s.collapseBranch,
            removeFromCollections: s.removeFromCollections,
        }))
    );

    const [isCollapsed, setIsCollapsed] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ id: string; label: string; paths: string[]; icon?: string; color?: string } | undefined>(undefined);

    const { handleNavigate } = useSidebarContextMenu(activePanel);

    const handleClick = useCallback(async (path: string, options?: NavigationOptions) => {
        const isMeta = !!options?.isMeta;
        if (!isMeta) {
            const state = useAppStore.getState();
            const panelId = state.layout[0]; // Sidebar default
            const panel = state.panels[panelId];
            if (panel && isSamePath(panel.path, path)) {
                state.closeTab(panelId, panel.activeTabIndex);
                return;
            }
        }
        await handleNavigate(path, options);
    }, [handleNavigate]);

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
                onClick={() => { setIsCollapsed(!isCollapsed); }}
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
                        {collections.map((item) => (
                            <CollectionItem
                                key={item.id}
                                item={item}
                                activePanel={activePanel}
                                panels={panels}
                                expandedPaths={expandedPaths}
                                handleExpand={handleExpand}
                                handleClick={handleClick}
                                removeFromCollections={removeFromCollections}
                                setEditData={setEditData}
                                setModalOpen={setModalOpen}
                            />
                        ))}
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
                        onClose={() => { setModalOpen(false); }}
                        initialData={editData}
                    />
                </div>
            </div>
        </div>
    );
};