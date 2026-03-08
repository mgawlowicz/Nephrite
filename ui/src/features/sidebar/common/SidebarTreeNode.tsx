import React from "react";
import { useAppStore } from "../../../store/useAppStore";
import { setPanelPath } from "../../../ipc/commands";
import { isSamePath } from "../../../utils/pathUtils";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import styles from "./sidebarShared.module.css";
import { DirectoryEntry } from "../../../ipc/types";

interface SidebarTreeNodeProps {
    entry: DirectoryEntry;
    depth?: number;
    onItemClick: (path: string, event: React.MouseEvent) => void;
}

import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../store/types";

export const SidebarTreeNode: React.FC<SidebarTreeNodeProps> = ({
    entry,
    depth = 0,
    onItemClick
}) => {
    const {
        leftPanel,
        rightPanel,
        activePanel,
        addTab,
        directoryTree,
        expandedPaths,
        loadDirectoryForTree,
        togglePathExpanded,
        collapseOther,
        collapseBranch
    } = useAppStore(
        useShallow((s: AppState) => ({
            leftPanel: s.leftPanel,
            rightPanel: s.rightPanel,
            activePanel: s.activePanel,
            addTab: s.addTab,
            directoryTree: s.directoryTree,
            expandedPaths: s.expandedPaths,
            loadDirectoryForTree: s.loadDirectoryForTree,
            togglePathExpanded: s.togglePathExpanded,
            collapseOther: s.collapseOther,
            collapseBranch: s.collapseBranch
        }))
    );

    const isExpanded = expandedPaths[entry.path];
    const children = directoryTree[entry.path];
    const canExpand = entry.is_dir && entry.has_subdirs;

    const isActive = isSamePath(leftPanel.path, entry.path) || isSamePath(rightPanel.path, entry.path);

    const getDirLabel = (path: string) => {
        const labels: string[] = [];
        if (isSamePath(leftPanel.path, path)) labels.push("1");
        if (isSamePath(rightPanel.path, path)) labels.push("2");
        return labels.length > 0 ? labels.join(", ") : null;
    };

    const handleExpand = async (path: string) => {
        const isExpanded = !!expandedPaths[path];
        if (!isExpanded) {
            collapseOther(path);
            togglePathExpanded(path);
            await loadDirectoryForTree(path);
        } else {
            collapseBranch(path);
        }
    };

    const marginLeft = 36 + depth * 24;

    return (
        <li key={entry.path}>
            <div
                className={`${styles.childItemRow} ${isActive ? styles.active : ""}`}
                style={{ marginLeft }}
                onClick={(e) => {
                    e.stopPropagation();
                    onItemClick(entry.path, e);
                }}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        onItemClick(entry.path, e as any);
                    } else if (e.key === " ") {
                        e.preventDefault();
                        handleExpand(entry.path);
                    }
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
                tabIndex={0}
                role="button"
                aria-expanded={isExpanded}
            >
                {canExpand && (
                    <span
                        className={styles.arrowContainer}
                        onClick={(e) => {
                            e.stopPropagation();
                            handleExpand(entry.path);
                        }}
                    >
                        <CaretIcon
                            className={`${styles.arrowIcon} ${isExpanded ? styles.arrowDown : ""}`}
                        />
                    </span>
                )}

                <FolderIcon
                    className={`${styles.folderIcon} ${entry.restricted ? styles.folderIconRestricted : ""}`}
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
                    style={{ "--depth": depth } as React.CSSProperties}
                >
                    {children
                        .filter((c) => c.is_dir)
                        .map((c) => (
                            <SidebarTreeNode
                                key={c.path}
                                entry={c}
                                depth={depth + 1}
                                onItemClick={onItemClick}
                            />
                        ))}
                </ul>
            )}
        </li>
    );
};
