import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useAppStore, DirectoryEntry } from "../../../store/useAppStore";
import { setPanelPath } from "../../../ipc/commands";
import styles from "./panel.module.css";
import { TabBar } from "./ui/tab-bar/TabBar";
import { DiskSelector } from "./ui/disk-selector/DiskSelector";
import { PathBreadcrumb } from "./ui/path-breadcrumb/PathBreadcrumb";
import { Toolbar } from "./ui/toolbar/Toolbar";
import { PanelHeader } from "./ui/panel-header/PanelHeader";
import { ListView } from "./views/ListView";
import { GridView } from "./views/GridView";
import { SkeletonView } from "./views/skeleton/SkeletonView";
import { usePanelActions } from "./hooks/usePanelActions";
import { usePanelSelection } from "./hooks/usePanelSelection";
import Dashboard from "../dashboard/Dashboard";
import { usePanelContextMenu } from "./hooks/usePanelContextMenu";
import { usePanelContextMenuConfigs } from "./hooks/usePanelContextMenuConfigs";
import { useFileSystemOperations } from "./hooks/useFileSystemOperations";
import { ContextGroup } from "./overlays/context-menu/ContextGroup";
import { ContextItem } from "./overlays/context-menu/context-item/ContextItem";
import { DetailsModal } from "./overlays/details-modal/DetailsModal";

interface PanelProps {
  panelId: "left" | "right";
}

export default function Panel({ panelId }: PanelProps) {
  const panel = useAppStore((state) => (panelId === "left" ? state.leftPanel : state.rightPanel));
  const theme = useAppStore((state) => state.theme);
  const isDark = theme === "dark";
  const {
    clearSelection,
    setActivePanel,
    selectAll,
    setMultiSelectMode,
    addTab
  } = useAppStore();

  const editingPath = panelId === "left" ? useAppStore((s) => s.leftEditingPath) : useAppStore((s) => s.rightEditingPath);
  const activePanel = useAppStore((s) => s.activePanel);

  const [lastClicked, setLastClicked] = useState<string | null>(null);
  const [detailsModal, setDetailsModal] = useState<DirectoryEntry | null>(null);
  // Delayed loading flag — skeleton only shows if loading takes >150ms (avoids flicker for fast navs)
  const [showSkeleton, setShowSkeleton] = useState(false);

  // --- Logic Hooks ---
  const { navigateTo, goUp, openEntry, rename, addTabAndNavigate } = usePanelActions(panelId);
  const { handleCopy, handleCut, handlePaste, handleRename, handleDelete } = useFileSystemOperations(panelId);
  const { contextMenu, handleContextMenu, closeContextMenu } = usePanelContextMenu(panelId);
  const { folderContextMenuConfig, fileContextMenuConfig } = usePanelContextMenuConfigs(panelId, closeContextMenu, setDetailsModal);

  // Show skeleton only after 150ms to avoid flicker on fast navigations
  useEffect(() => {
    if (!panel.loading) {
      setShowSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setShowSkeleton(true), 150);
    return () => clearTimeout(timer);
  }, [panel.loading]);

  // --- Sorting & Root Logic ---
  const isRoot = useMemo(() => {
    if (!panel.path) return true;
    if (panel.path.startsWith("vfs://collection/")) return true;
    const cleanPath = panel.path.replace(/^\\\\\?\\\s*/, "");
    return cleanPath === "/" || /^[A-Z]:\\?$/i.test(cleanPath);
  }, [panel.path]);

  const sortedEntries = panel.entries;

  const sortedPaths = useMemo(() => sortedEntries.map((e) => e.path), [sortedEntries]);

  const { handleSelect } = usePanelSelection(panelId, sortedPaths);

  // --- Handlers ---
  const handleSortChange = async (key: typeof panel.sortKey) => {
    let newDir = panel.sortDir;
    if (panel.sortKey === key) {
      newDir = panel.sortDir === "asc" ? "desc" : "asc";
    } else {
      newDir = "asc";
    }
    useAppStore.getState().setPanel(panelId, { sortKey: key, sortDir: newDir });

    if (panel.path) {
      await setPanelPath(panelId, panel.path, key, newDir);
    }
  };

  const handleAuxClick = useCallback((e: React.MouseEvent, entry: DirectoryEntry) => {
    if (e.button === 1 && entry.is_dir) {
      e.preventDefault();
      e.stopPropagation();
      // Read ctrlKey synchronously — React recycles SyntheticEvent objects after the handler returns,
      // so accessing e.ctrlKey after any await would return undefined/false.
      const isCtrl = e.ctrlKey;
      const targetId = isCtrl ? (panelId === "left" ? "right" : "left") : panelId;
      addTabAndNavigate(entry.path, targetId);
    }
  }, [panelId, addTabAndNavigate]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Reaguj tylko jeśli ten panel jest aktywny
      if (activePanel !== panelId) return;

      const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (isInput) return;

      if (e.ctrlKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        selectAll(panelId);
        setMultiSelectMode(true);
      } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        handleCopy();
      } else if (e.ctrlKey && e.key.toLowerCase() === "x") {
        e.preventDefault();
        handleCut();
      } else if (e.ctrlKey && e.key.toLowerCase() === "v") {
        e.preventDefault();
        handlePaste();
      } else if (e.key === "Delete") {
        e.preventDefault();
        handleDelete();
      } else if (e.key === "F2") {
        e.preventDefault();
        handleRename();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [panelId, activePanel, selectAll, setMultiSelectMode, handleCopy, handleCut, handlePaste, handleDelete, handleRename]);

  // --- Helpers ---
  const formatSize = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
  };

  const getSelectedDetails = () => {
    const selectedEntries = panel.entries.filter((e) => panel.selected.includes(e.path));
    const selectedFolders = selectedEntries.filter((e) => e.is_dir).length;
    const selectedFiles = selectedEntries.filter((e) => !e.is_dir).length;
    const totalFolders = panel.entries.filter((e) => e.is_dir).length;
    const totalFiles = panel.entries.filter((e) => !e.is_dir).length;
    const selectedSize = selectedEntries.filter((e) => !e.is_dir).reduce((sum, e) => sum + e.size, 0);

    return `${selectedFolders}/${totalFolders} folders, ${selectedFiles}/${totalFiles} files, ${formatSize(selectedSize)} selected`;
  };

  return (
    <div
      className={`${styles.panel} ${isDark ? styles.dark : ""}`}
      onClick={() => setActivePanel(panelId)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <TabBar panelId={panelId} />
      {panel.path ? (
        <>
          <div className={styles.breadcrumb}>
            <DiskSelector panelId={panelId} />
            <PathBreadcrumb path={panel.path} maxVisible={3} onNavigate={navigateTo} />
          </div>
          <div className={styles.toolbar}>
            <Toolbar panelId={panelId} />
          </div>

          {panel.viewMode === "list" && (
            <PanelHeader sortKey={panel.sortKey} sortDir={panel.sortDir} onSortChange={handleSortChange} />
          )}

          <div className={styles.viewContainer} onMouseDown={() => clearSelection(panelId)}>
            {showSkeleton ? (
              <SkeletonView viewMode={panel.viewMode} />
            ) : (
              <>
                {panel.viewMode === "list" ? (
                  <ListView
                    entries={sortedEntries}
                    selectedPaths={panel.selected}
                    editingPath={editingPath}
                    isRoot={isRoot}
                    isEmpty={panel.entries.length === 0}
                    theme={theme}
                    panelId={panelId}
                    onSelect={(e, path) => handleSelect(e, path, lastClicked, setLastClicked)}
                    onOpen={openEntry}
                    onGoUp={goUp}
                    onContextMenu={handleContextMenu}
                    onAuxClick={handleAuxClick}
                    onRename={rename}
                  />
                ) : (
                  <GridView
                    entries={sortedEntries}
                    selectedPaths={panel.selected}
                    editingPath={editingPath}
                    theme={theme}
                    onSelect={(e, path) => handleSelect(e, path, lastClicked, setLastClicked)}
                    onOpen={openEntry}
                    onContextMenu={handleContextMenu}
                    onAuxClick={handleAuxClick}
                    onRename={rename}
                  />
                )}
              </>
            )}
          </div>
          <div className={styles.selectedDetails}>{getSelectedDetails()}</div>
        </>
      ) : (
        <Dashboard />
      )}

      {
        contextMenu && (
          <div
            className={`${styles.contextMenu} context-menu`}
            style={{ position: "fixed", top: contextMenu.y, left: contextMenu.x }}
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const config = contextMenu.entry.is_dir ? folderContextMenuConfig(contextMenu.entry) : fileContextMenuConfig(contextMenu.entry);
              return (
                <>
                  {config.groups.map((group: any[], i: number) => <ContextGroup key={i} items={group} />)}
                  <ContextItem label={config.details.label} shortcut={config.details.shortcut} onClick={config.details.onClick} />
                </>
              );
            })()}
          </div>
        )
      }

      {detailsModal && (
        <DetailsModal entry={detailsModal} onClose={() => setDetailsModal(null)} />
      )}
    </div >
  );
}
