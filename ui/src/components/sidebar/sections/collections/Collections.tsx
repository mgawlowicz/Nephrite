import React, { useState } from "react";
import styles from "./collections.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath } from "../../../../ipc/commands";
import { AddCollectionsModal } from "./AddCollectionsModal";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";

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

export const Collections: React.FC = () => {
    const theme = useAppStore((state) => state.theme);
    const isDark = theme === "dark";

    const { leftPanel, rightPanel, activePanel, addTab } = useAppStore();

    // ⭐ NEW: trwałe kolekcje z backendu zamiast lokalnego useState
    const collections = useAppStore((s) => s.collections);

    // store actions
    const loadDirectoryForTree = useAppStore((s) => s.loadDirectoryForTree);
    const togglePathExpanded = useAppStore((s) => s.togglePathExpanded);
    const directoryTree = useAppStore((s) => s.directoryTree);
    const expandedPaths = useAppStore((s) => s.expandedPaths);
    const collapseOther = useAppStore((s) => s.collapseOther);
    const collapseBranch = useAppStore((s) => s.collapseBranch);

    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ id: string; label: string; paths: string[]; icon?: string; color?: string } | undefined>(undefined);

    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, collectionId: string } | null>(null);
    const contextMenuRef = React.useRef<HTMLDivElement>(null);
    const removeFromCollections = useAppStore((s) => s.removeFromCollections);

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


    const handleClick = async (item: any, event: React.MouseEvent) => {
        const vfsPath = `vfs://collection/${item.id}`;

        // Jeśli kolekcja ma dokładnie jeden folder, używamy go bezpośrednio.
        // W przeciwnym razie używamy widoku wirtualnego vfs://
        const targetPath = item.paths.length === 1
            ? item.paths[0]
            : vfsPath;

        const panelId = event.ctrlKey ? "right" : "left";
        const panel = panelId === "left" ? leftPanel : rightPanel;

        if (panel.path === targetPath) {
            useAppStore.getState().setPanel(panelId, {
                ...panel,
                path: "",
                entries: [],
            });
            return;
        }

        await setPanelPath(panelId, targetPath, panel.sortKey, panel.sortDir);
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
                        const panelId = e.ctrlKey ? "right" : "left";
                        const panel = panelId === "left" ? leftPanel : rightPanel;
                        setPanelPath(panelId, entry.path, panel.sortKey, panel.sortDir);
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
            <div className={`${styles.label} ${isDark ? styles.dark : ""}`}>
                <img
                    src="/assets/outlined-icons/new-icons/circle-fill-purple.svg"
                />
                <span>Collections</span>
            </div>

            <ul className={styles.sidebarSectionList}>
                {collections.map((item) => {
                    const vfsPath = `vfs://collection/${item.id}`;
                    // Use directly the path if there's only one, otherwise use VFS
                    const targetPath = item.paths.length === 1 ? item.paths[0] : vfsPath;

                    const children = directoryTree[targetPath];
                    const isActive = leftPanel.path === targetPath || rightPanel.path === targetPath;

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
                            >
                                {canExpand && (
                                    <img
                                        src="/assets/outlined-icons/new-icons/caret-right-fill.svg"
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

                                {item.icon && (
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
                                            width: "20px",
                                            height: "20px",
                                        }}
                                    />
                                )}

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
                                            {children
                                                .filter((x) => x.is_dir)
                                                .map((entry) => renderNode(entry))}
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
                        <img src="/assets/outlined-icons/new-icons/plus.svg" />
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
                    style={{ position: "fixed", top: contextMenu.y, left: contextMenu.x, zIndex: 1000, background: isDark ? "#2a2a2a" : "#fff", border: "1px solid #444", borderRadius: "6px", padding: "4px", boxShadow: "0 4px 6px rgba(0,0,0,0.3)", width: "160px" }}
                    onClick={(e) => e.stopPropagation()}
                >
                    <div
                        style={{ padding: "8px 12px", cursor: "pointer", fontSize: "13px", color: isDark ? "#eee" : "#111", borderRadius: "4px" }}
                        onMouseEnter={(e) => e.currentTarget.style.background = isDark ? "#444" : "#f0f0f0"}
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
                        onMouseEnter={(e) => e.currentTarget.style.background = isDark ? "#444" : "#f0f0f0"}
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
    );
};