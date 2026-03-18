import React from "react";
import { useAppStore } from "../../../store/useAppStore";
import { isSamePath } from "../../../utils/pathUtils";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import styles from "./sidebarShared.module.css";
import { DirectoryEntry } from "../../../ipc/types";
import { useShallow } from "zustand/react/shallow";
import { AppState, NavigationOptions } from "../../../store/types";
import { useSidebarTree } from "../hooks/useSidebarTree";
import { useSidebarContextMenu } from "../hooks/useSidebarContextMenu";

interface SidebarTreeNodeProps {
    entry: DirectoryEntry;
    depth?: number;
    onItemClick: (path: string, options?: NavigationOptions) => void;
}

export const SidebarTreeNode: React.FC<SidebarTreeNodeProps> = ({
    entry,
    depth = 0,
    onItemClick
}) => {
    const {
        activePanel,
        panels,
        expandedPaths,
        togglePathExpanded,
        collapseOther,
        collapseBranch,
    } = useAppStore(
        useShallow((s: AppState) => ({
            activePanel: s.activePanel,
            panels: s.panels,
            expandedPaths: s.expandedPaths,
            togglePathExpanded: s.togglePathExpanded,
            collapseOther: s.collapseOther,
            collapseBranch: s.collapseBranch,
        }))
    );

    const { handleNavigate, showDirectoryMenu } = useSidebarContextMenu(activePanel);

    const isExpanded = !!expandedPaths[entry.path];
    const canExpand = entry.is_dir && entry.has_subdirs;
    const { data: children } = useSidebarTree(entry.path, isExpanded && canExpand);

    const isActive = Object.values(panels).some(p => isSamePath(p.path, entry.path));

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
        if (!isExpanded) {
            collapseOther(path);
            togglePathExpanded(path);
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
                    onItemClick(entry.path, { isMeta: e.ctrlKey || e.metaKey });
                }}
                onContextMenu={(e) => { showDirectoryMenu(e, entry); }}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        onItemClick(entry.path);
                    } else if (e.key === " ") {
                        e.preventDefault();
                        void handleExpand(entry.path);
                    }
                }}
                onAuxClick={async (e) => {
                    if (e.button === 1) { // Middle click
                        e.stopPropagation();
                        e.preventDefault();
                        await handleNavigate(entry.path, { isMeta: e.ctrlKey });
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
                            void handleExpand(entry.path);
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
