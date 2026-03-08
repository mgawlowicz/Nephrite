import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useAppStore, DirectoryEntry } from "../../../store/useAppStore";
import { setPanelPath, openDirectory } from "../../../ipc/commands";
import styles from "./panel.module.css";
import { TabBar } from "./ui/tab-bar/TabBar";
import { PathBreadcrumb } from "./ui/path-breadcrumb/PathBreadcrumb";
import { Toolbar } from "./ui/toolbar/Toolbar";
import { PanelHeader } from "./ui/panel-header/PanelHeader";
import { PanelFooter } from "./ui/panel-footer/PanelFooter";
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
  const setFilterType = useAppStore((s) => s.setFilterType);
  const setFilter = useAppStore((s) => s.setFilter);
  const setFilterActive = useAppStore((s) => s.setFilterActive);
  const clearSelection = useAppStore((s) => s.clearSelection);
  const setActivePanel = useAppStore((s) => s.setActivePanel);
  const selectAll = useAppStore((s) => s.selectAll);
  const setMultiSelectMode = useAppStore((s) => s.setMultiSelectMode);
  const addTab = useAppStore((s) => s.addTab);
  const setPanel = useAppStore((s) => s.setPanel);

  const editingPath = panelId === "left" ? useAppStore((s) => s.leftEditingPath) : useAppStore((s) => s.rightEditingPath);
  const activePanel = useAppStore((s) => s.activePanel);

  // Reset filter on navigation
  useEffect(() => {
    setFilterType(panelId, null);
    setFilter(panelId, "");
    setFilterActive(panelId, false);
  }, [panel.path, panelId, setFilterType, setFilter, setFilterActive]);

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

  const filteredEntries = useMemo(() => {
    let result = panel.entries;

    // Apply Type Filter
    if (panel.filterType) {
      if (panel.filterType === "folders") {
        result = result.filter((e) => e.is_dir);
      } else if (panel.filterType === "files") {
        result = result.filter((e) => !e.is_dir);
      } else {
        // Filter by extension (e.g. ".txt", "(no ext)")
        const ext = panel.filterType.toLowerCase();
        if (ext === "(no ext)") {
          result = result.filter((e) => !e.is_dir && !e.name.includes("."));
        } else {
          result = result.filter((e) => !e.is_dir && e.name.toLowerCase().endsWith(ext));
        }
      }
    }

    return result;
  }, [panel.entries, panel.filterType]);

  const uniqueExtensions = useMemo(() => {
    const exts = new Set<string>();
    panel.entries.forEach(e => {
      if (!e.is_dir) {
        const parts = e.name.split('.');
        if (parts.length > 1) {
          exts.add('.' + parts.pop()?.toLowerCase());
        } else {
          exts.add('(no ext)');
        }
      }
    });
    return Array.from(exts).sort();
  }, [panel.entries]);

  const sortedPaths = useMemo(() => filteredEntries.map((e) => e.path), [filteredEntries]);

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
      setPanel(panelId, { loading: true });
      await setPanelPath(panelId, panel.path, key, newDir, panel.sortGrouped);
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

  return (
    <div
      className={styles.panel}
      onClick={() => setActivePanel(panelId)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <TabBar panelId={panelId} />
      {panel.path ? (
        <>
          <div className={styles.breadcrumb}>
            <PathBreadcrumb path={panel.path} maxVisible={3} onNavigate={navigateTo} />
          </div>
          <div className={styles.toolbar}>
            <Toolbar panelId={panelId} uniqueExtensions={uniqueExtensions} />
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
                    entries={filteredEntries}
                    selectedPaths={panel.selected}
                    editingPath={editingPath}
                    isRoot={isRoot}
                    isEmpty={filteredEntries.length === 0}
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
                    entries={filteredEntries}
                    selectedPaths={panel.selected}
                    editingPath={editingPath}
                    isRoot={isRoot}
                    onSelect={(e, path) => handleSelect(e, path, lastClicked, setLastClicked)}
                    onGoUp={goUp}
                    onOpen={openEntry}
                    onContextMenu={handleContextMenu}
                    onAuxClick={handleAuxClick}
                    onRename={rename}
                  />
                )}
              </>
            )}
          </div>
          <PanelFooter panelId={panelId} />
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
