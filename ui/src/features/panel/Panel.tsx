import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useAppStore } from "../../store/useAppStore";
import { getPanel, getOtherPanelId } from "../../store/types";
import { DirectoryEntry } from "../../ipc/types";
import { setPanelPath } from "../../ipc/commands";
import styles from "./panel.module.css";
import { TabBar } from "./components/tab-bar/TabBar";
import { PathBreadcrumb } from "./components/path-breadcrumb/PathBreadcrumb";
import { Toolbar } from "./components/toolbar/Toolbar";
import { PanelHeader } from "./components/panel-header/PanelHeader";
import { PanelFooter } from "./components/panel-footer/PanelFooter";
import { ListView } from "./views/ListView";
import { GridView } from "./views/GridView";
import { SkeletonView } from "./views/skeleton/SkeletonView";
import { usePanelActions } from "./hooks/usePanelActions";
import { usePanelSelection } from "./hooks/usePanelSelection";
import { usePanelContextMenu } from "./hooks/usePanelContextMenu";
import { usePanelShortcuts } from "./hooks/usePanelShortcuts";
import { usePanelFiltering } from "./hooks/usePanelFiltering";
import Dashboard from "../dashboard/Dashboard";
import { FilePreviewer } from "../preview/FilePreviewer";
import { useShallow } from "zustand/react/shallow";
import { useDroppable } from "@dnd-kit/core";

interface PanelProps {
  panelId: string;
}

export default function Panel({ panelId }: PanelProps) {
  const {
    panel,
    editingPath,
    activePanel,
    setIsFilterActive,
    setFilter,
    setFilterType,
    clearSelection,
    setActivePanel,
    setPanel,
  } = useAppStore(
    useShallow((s) => ({
      panel: getPanel(s, panelId),
      editingPath: s.editingPaths[panelId] || null,
      activePanel: s.activePanel,
      setIsFilterActive: s.setIsFilterActive,
      setFilter: s.setFilter,
      setFilterType: s.setFilterType,
      clearSelection: s.clearSelection,
      setActivePanel: s.setActivePanel,
      setPanel: s.setPanel,
    }))
  );

  const { setNodeRef, isOver } = useDroppable({
    id: `panel-${panelId}`,
  });

  const { filteredEntries, uniqueExtensions } = usePanelFiltering(
    panelId,
    panel,
    setIsFilterActive,
    setFilter,
    setFilterType
  );

  const activeTab = useMemo(() => {
    if (!panel) return null;
    return panel.tabs[panel.activeTabIndex] || panel.tabs[0];
  }, [panel?.tabs, panel?.activeTabIndex]);

  if (!panel) return null;

  const [lastClicked, setLastClicked] = useState<string | null>(null);
  // Delayed loading flag — skeleton only shows if loading takes >150ms (avoids flicker for fast navs)
  const [showSkeleton, setShowSkeleton] = useState(false);

  // --- Logic Hooks ---
  const { navigateTo, goUp, openEntry, rename, addTabAndNavigate } = usePanelActions(panelId);
  const { handleContextMenu, handleEmptyContextMenu } = usePanelContextMenu(panelId);
  const { handleSelect } = usePanelSelection(panelId, useMemo(() => filteredEntries.map((e) => e.path), [filteredEntries]));

  usePanelShortcuts(panelId, activePanel, panel);

  const previewEntry = useAppStore((state) => {
    if (activeTab?.viewMode !== "quick-view") return null;
    const otherPanelId = getOtherPanelId(state, panelId);
    if (otherPanelId !== panelId && state.panels[otherPanelId]) {
      const otherState = state.panels[otherPanelId];
      if (otherState.selected.length === 1) {
          const path = otherState.selected[0];
          return otherState.entries.find(e => e.path === path) || null;
      }
    }
    return null;
  });

  // --- Handlers ---
  const handleSortChange = async (key: any) => {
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
      const isCtrl = e.ctrlKey;
      let targetId = panelId;
      if (isCtrl) {
          const state = useAppStore.getState();
          targetId = getOtherPanelId(state, panelId);
          if (targetId === panelId && Object.keys(state.panels).length === 1) {
              state.splitPanel(panelId);
              targetId = useAppStore.getState().activePanel;
          }
      }
      addTabAndNavigate(entry.path, targetId);
    }
  }, [panelId, addTabAndNavigate]);

  // Show skeleton only after 150ms to avoid flicker on fast navigations
  useEffect(() => {
    if (!panel.loading) {
      setShowSkeleton(false);
      return;
    }
    const timer = setTimeout(() => setShowSkeleton(true), 150);
    return () => clearTimeout(timer);
  }, [panel.loading]);

  const isRoot = useMemo(() => {
    if (!panel.path) return true;
    if (panel.path.startsWith("vfs://collection/")) return true;
    const cleanPath = panel.path.replace(/^\\\\\?\\\s*/, "");
    return cleanPath === "/" || /^[A-Z]:\\?$/i.test(cleanPath);
  }, [panel.path]);

  return (
    <div
      className={styles.panel}
      onClick={() => setActivePanel(panelId)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <TabBar panelId={panelId} />
      <div 
        ref={setNodeRef} 
        className={[styles.panelDroppable, isOver ? styles.isOver : ""].join(" ")}
      >
        {panel.path ? (
          <>
            {activeTab?.viewMode !== "quick-view" && (
              <>
                <div className={styles.breadcrumb}>
                  <PathBreadcrumb path={panel.path} maxVisible={3} onNavigate={navigateTo} />
                </div>
                <div className={styles.toolbar}>
                  <Toolbar panelId={panelId} uniqueExtensions={uniqueExtensions} />
                </div>

                {activeTab?.viewMode === "list" && (
                  <PanelHeader sortKey={panel.sortKey} sortDir={panel.sortDir} onSortChange={handleSortChange} />
                )}
              </>
            )}

            <div className={styles.viewContainer} onMouseDown={() => clearSelection(panelId)} onContextMenu={handleEmptyContextMenu}>
              {showSkeleton ? (
                <SkeletonView viewMode={activeTab?.viewMode === "grid" ? "grid" : "list"} />
              ) : (
                <>
                  {activeTab?.viewMode === "list" ? (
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
                      setActivePanel={setActivePanel}
                    />
                  ) : activeTab?.viewMode === "grid" ? (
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
                      panelId={panelId}
                      setActivePanel={setActivePanel}
                    />
                  ) : (
                    <FilePreviewer entry={previewEntry} />
                  )}
                </>
              )}
            </div>
            {activeTab?.viewMode !== "quick-view" && <PanelFooter panelId={panelId} />}
          </>
        ) : (
          <Dashboard />
        )}
      </div>
    </div >
  );
}
