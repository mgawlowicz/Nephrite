import React from "react";
import { ListView } from "../views/ListView";
import { GridView } from "../views/GridView";
import Dashboard from "../../dashboard/Dashboard";

const FilePreviewer = React.lazy(() =>
    import("../../preview/FilePreviewer").then((m) => ({ default: m.FilePreviewer }))
);
import { SkeletonView } from "../views/skeleton/SkeletonView";
import styles from "../panel.module.css";
import { DirectoryEntry } from "../../../ipc/types";
import { Tab } from "../../../store/types";

interface PanelViewSwitcherProps {
    showSkeleton: boolean;
    activeTab: Tab | null;
    filteredEntries: DirectoryEntry[];
    selectedPaths: string[];
    editingPath: string | null;
    isRoot: boolean;
    panelId: string;
    onSelect: (e: React.MouseEvent | React.KeyboardEvent | undefined, path: string) => void;
    onOpen: (entry: DirectoryEntry | { path: string, is_dir: boolean }) => void;
    onGoUp: () => void;
    onContextMenu: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onEmptyContextMenu: (e: React.MouseEvent) => void;
    onAuxClick: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onRename: (oldPath: string, newName: string) => void;
    setActivePanel: (panelId: string) => void;
    clearSelection: (panelId: string) => void;
    previewEntry: DirectoryEntry | null;
}

export const PanelViewSwitcher: React.FC<PanelViewSwitcherProps> = ({
    showSkeleton,
    activeTab,
    filteredEntries,
    selectedPaths,
    editingPath,
    isRoot,
    panelId,
    onSelect,
    onOpen,
    onGoUp,
    onContextMenu,
    onEmptyContextMenu,
    onAuxClick,
    onRename,
    setActivePanel,
    clearSelection,
    previewEntry
}) => {
    return (
        <div className={styles.viewContainer} onMouseDown={() => { clearSelection(panelId); }} onContextMenu={onEmptyContextMenu}>
            {showSkeleton ? (
                <SkeletonView viewMode={activeTab?.viewMode === "grid" ? "grid" : "list"} />
            ) : (
                <>
                    {activeTab?.viewMode === "list" ? (
                        <ListView
                            entries={filteredEntries}
                            selectedPaths={selectedPaths}
                            editingPath={editingPath}
                            isRoot={isRoot}
                            isEmpty={filteredEntries.length === 0}
                            panelId={panelId}
                            onSelect={onSelect}
                            onOpen={onOpen}
                            onGoUp={onGoUp}
                            onContextMenu={onContextMenu}
                            onAuxClick={onAuxClick}
                            onRename={onRename}
                            setActivePanel={setActivePanel}
                        />
                    ) : activeTab?.viewMode === "grid" ? (
                        <GridView
                            entries={filteredEntries}
                            selectedPaths={selectedPaths}
                            editingPath={editingPath}
                            isRoot={isRoot}
                            onSelect={onSelect}
                            onGoUp={onGoUp}
                            onOpen={onOpen}
                            onContextMenu={onContextMenu}
                            onAuxClick={onAuxClick}
                            onRename={onRename}
                            panelId={panelId}
                            setActivePanel={setActivePanel}
                        />
                    ) : activeTab?.viewMode === "quick-view" ? (
                        <React.Suspense fallback={<div style={{ padding: 24 }}>Loading preview...</div>}>
                            <FilePreviewer entry={previewEntry} />
                        </React.Suspense>
                    ) : (
                        <Dashboard />
                    )}
                </>
            )}
        </div>
    );
};
