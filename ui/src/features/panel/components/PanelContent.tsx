import React, { useMemo, useState, useEffect, useCallback } from "react";
import { useAppStore } from "../../../store/useAppStore";
import { getOtherPanelId } from "../../../store/types";
import { DirectoryEntry } from "../../../ipc/types";
import { setPanelPath } from "../../../ipc/commands";
import styles from "../panel.module.css";
import { PathBreadcrumb } from "./path-breadcrumb/PathBreadcrumb";
import { Toolbar } from "./toolbar/Toolbar";
import { PanelHeader } from "./panel-header/PanelHeader";
import { PanelFooter } from "./panel-footer/PanelFooter";
import { usePanelActions } from "../hooks/usePanelActions";
import { usePanelSelection } from "../hooks/usePanelSelection";
import { usePanelContextMenu } from "../hooks/usePanelContextMenu";
import { usePanelShortcuts } from "../hooks/usePanelShortcuts";
import { usePanelFiltering } from "../hooks/usePanelFiltering";
import { usePanelEntries } from "../hooks/usePanelEntries";
import Dashboard from "../../dashboard/Dashboard";
import { useQueryClient } from "@tanstack/react-query";
import { PanelDropZones } from "./PanelDropZones";
import { PanelViewSwitcher } from "./PanelViewSwitcher";
import { AppState, PanelState, Tab } from "../../../store/types";

interface PanelContentProps {
  panelId: string;
  panel: PanelState;
  activeTab: Tab | null;
}

export const PanelContent: React.FC<PanelContentProps> = ({ panelId, panel, activeTab }) => {
  const editingPath = useAppStore((s: AppState) => s.editingPaths[panelId] || null);
  const activePanel = useAppStore((s: AppState) => s.activePanel);
  const layoutLength = useAppStore((s: AppState) => s.layout.length);
  
  const setIsFilterActive = useAppStore((s: AppState) => s.setIsFilterActive);
  const setFilter = useAppStore((s: AppState) => s.setFilter);
  const setFilterType = useAppStore((s: AppState) => s.setFilterType);
  const clearSelection = useAppStore((s: AppState) => s.clearSelection);
  const setActivePanel = useAppStore((s: AppState) => s.setActivePanel);
  const setPanel = useAppStore((s: AppState) => s.setPanel);

  const { entries, isLoading: queryLoading } = usePanelEntries(panelId);
  const queryClient = useQueryClient();

  const { filteredEntries, uniqueExtensions } = usePanelFiltering(
    panelId,
    panel,
    entries,
    setIsFilterActive,
    setFilter,
    setFilterType
  );

  const [lastClicked, setLastClicked] = useState<string | null>(null);
  const [showSkeleton, setShowSkeleton] = useState(false);

  const { navigateTo, goUp, openEntry, rename, addTabAndNavigate } = usePanelActions(panelId);
  const { handleContextMenu, handleEmptyContextMenu } = usePanelContextMenu(panelId);
  const { handleSelect } = usePanelSelection(panelId, useMemo(() => filteredEntries.map((e) => e.path), [filteredEntries]));

  usePanelShortcuts(panelId, activePanel, panel, entries);

  const previewEntry = useAppStore(useCallback((state: AppState) => {
    if (activeTab?.viewMode !== "quick-view") return null;
    const otherPanelId = getOtherPanelId(state, panelId);
    if (otherPanelId !== panelId && state.panels[otherPanelId]) {
      const otherState = state.panels[otherPanelId];
      if (otherState.selected.length === 1) {
          const path = otherState.selected[0];
          const otherEntries = queryClient.getQueryData<DirectoryEntry[]>(['entries', otherState.path]);
          return otherEntries?.find(e => e.path === path) || null;
      }
    }
    return null;
  }, [activeTab?.viewMode, panelId, queryClient]));

  const handleSortChange = (key: "name" | "type" | "size" | "modified" | "owner" | "permissions" | "created") => {
    const newDir = panel.sortKey === key
      ? (panel.sortDir === "asc" ? "desc" : "asc")
      : "asc";
    setPanel(panelId, { sortKey: key, sortDir: newDir });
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
      void addTabAndNavigate(entry.path, targetId);
    }
  }, [panelId, addTabAndNavigate]);

  useEffect(() => {
    if (panel.path) {
      void setPanelPath(panelId, panel.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
    }
    // Only on mount to sync initial state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isLoading = panel.loading || queryLoading;

  useEffect(() => {
    if (!isLoading) {
      setShowSkeleton(false);
      return;
    }
    const timer = setTimeout(() => { setShowSkeleton(true); }, 150);
    return () => { clearTimeout(timer); };
  }, [isLoading]);

  const isRoot = useMemo(() => {
    if (!panel.path) return true;
    if (panel.path.startsWith("vfs://collection/")) return true;
    const cleanPath = panel.path.replace(/^\\\\\?\\\s*/, "");
    return cleanPath === "/" || /^[A-Z]:\\?$/i.test(cleanPath);
  }, [panel.path]);

  if (!panel.path) return <Dashboard />;

  return (
    <div className={styles.panelDroppable}>
      <PanelDropZones panelId={panelId} layoutLength={layoutLength} />
      {activeTab?.viewMode !== "quick-view" && (
        <>
          <div className={styles.breadcrumb}>
            <PathBreadcrumb path={panel.path} maxVisible={3} onNavigate={navigateTo} />
          </div>
          <div className={styles.toolbar}>
            <Toolbar panelId={panelId} uniqueExtensions={uniqueExtensions} entries={entries} />
          </div>
          {activeTab?.viewMode === "list" && (
            <PanelHeader sortKey={panel.sortKey} sortDir={panel.sortDir} onSortChange={handleSortChange} />
          )}
        </>
      )}

      <PanelViewSwitcher
          showSkeleton={showSkeleton}
          activeTab={activeTab}
          filteredEntries={filteredEntries}
          selectedPaths={panel.selected}
          editingPath={editingPath}
          isRoot={isRoot}
          panelId={panelId}
          onSelect={(e, path) => { handleSelect(e, path, lastClicked, setLastClicked); }}
          onOpen={openEntry}
          onGoUp={goUp}
          onContextMenu={handleContextMenu}
          onEmptyContextMenu={handleEmptyContextMenu}
          onAuxClick={handleAuxClick}
          onRename={rename}
          setActivePanel={setActivePanel}
          clearSelection={clearSelection}
          previewEntry={previewEntry}
      />
      {activeTab?.viewMode !== "quick-view" && <PanelFooter panelId={panelId} entries={entries} />}
    </div>
  );
};
