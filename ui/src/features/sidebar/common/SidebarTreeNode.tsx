import React from "react";
import { useAppStore } from "../../../store/useAppStore";
import { setPanelPath } from "../../../ipc/commands";
import { isSamePath } from "../../../utils/pathUtils";
import { getOtherPanelId } from "../../../store/types";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import InfoIcon from "/assets/outlined-icons/new-icons/info.svg?react";
import styles from "./sidebarShared.module.css";
import { DirectoryEntry } from "../../../ipc/types";
import { handleRevealInExplorer, openTerminal } from "../../../ipc/commands";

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
        panels,
        activePanel,
        addTab,
        directoryTree,
        expandedPaths,
        loadDirectoryForTree,
        togglePathExpanded,
        collapseOther,
        collapseBranch,
        showContextMenu
    } = useAppStore(
        useShallow((s: AppState) => ({
            panels: s.panels,
            activePanel: s.activePanel,
            addTab: s.addTab,
            directoryTree: s.directoryTree,
            expandedPaths: s.expandedPaths,
            loadDirectoryForTree: s.loadDirectoryForTree,
            togglePathExpanded: s.togglePathExpanded,
            collapseOther: s.collapseOther,
            collapseBranch: s.collapseBranch,
            showContextMenu: s.showContextMenu
        }))
    );

    const isExpanded = expandedPaths[entry.path];
    const children = directoryTree[entry.path];
    const canExpand = entry.is_dir && entry.has_subdirs;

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
                onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();

                    const state = useAppStore.getState();
                    const activePanelId = state.activePanel;
                    const panels = state.panels;
                    const addTab = state.addTab;

                    showContextMenu(e.clientX, e.clientY, [
                        {
                            type: "custom_action",
                            id: "open",
                            label: "Open",
                            onClick: () => onItemClick(entry.path, { ctrlKey: false } as any)
                        },
                        {
                            type: "custom_action",
                            id: "openInNewTab",
                            label: "Open in New Tab",
                            onClick: () => {
                                addTab(activePanelId, entry.path);
                                const p = panels[activePanelId];
                                setPanelPath(activePanelId, entry.path, p?.sortKey || "name", p?.sortDir || "asc");
                            }
                        },
                        {
                            type: "custom_action",
                            id: "openInOtherPanel",
                            label: "Open in Other Panel",
                            onClick: () => {
                                const state = useAppStore.getState();
                                let otherPanelId = getOtherPanelId(state, activePanelId);
                                
                                if (otherPanelId === activePanelId && state.layout.length < 2) {
                                    state.splitPanel(activePanelId);
                                    otherPanelId = useAppStore.getState().layout[1];
                                }
                                
                                state.addTab(otherPanelId, entry.path);
                                const p = useAppStore.getState().panels[otherPanelId];
                                setPanelPath(otherPanelId, entry.path, p?.sortKey || "name", p?.sortDir || "asc");
                            }
                        },
                        { type: "separator", id: "sep1" },
                        {
                            type: "custom_action",
                            id: "revealInExplorer",
                            label: "Reveal in Explorer",
                            onClick: () => handleRevealInExplorer(entry.path)
                        },
                        {
                            type: "custom_action",
                            id: "openTerminal",
                            label: "Open in Terminal",
                            onClick: () => openTerminal(entry.path)
                        },
                        {
                            type: "custom_action",
                            id: "copyPath",
                            label: "Copy path",
                            onClick: () => {
                                navigator.clipboard.writeText(entry.path);
                                useAppStore.getState().addToast("Path copied to clipboard", "success");
                            }
                        },
                        { type: "separator", id: "sep2" },
                        {
                            type: "custom_action",
                            id: "properties",
                            label: "Properties",
                            onClick: () => useAppStore.getState().setDetailsModal(entry)
                        }
                    ], { panelId: activePanelId, target: null, selection: [] });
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
                        addTab(targetPanel, entry.path);
                        const targetPanelObj = useAppStore.getState().panels[targetPanel];
                        await setPanelPath(targetPanel, entry.path, targetPanelObj?.sortKey || "type", targetPanelObj?.sortDir || "asc");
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
