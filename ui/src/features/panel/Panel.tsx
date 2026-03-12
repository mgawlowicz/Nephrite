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
import Dashboard from "../dashboard/Dashboard";
import { usePanelContextMenu } from "./hooks/usePanelContextMenu";
import { commandRegistry } from "../../commands/CommandRegistry";
import { CommandContext } from "../../commands/types";
import { DetailsModal } from "./modals/details-modal/DetailsModal";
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
    setFilterType,
    setFilter,
    setFilterActive,
    clearSelection,
    setActivePanel,
    setPanel,
    setDetailsModal,
    detailsModal
  } = useAppStore(
    useShallow((s) => ({
      panel: getPanel(s, panelId),
      editingPath: s.editingPaths[panelId] || null,
      activePanel: s.activePanel,
      setFilterType: s.setFilterType,
      setFilter: s.setFilter,
      setFilterActive: s.setFilterActive,
      clearSelection: s.clearSelection,
      setActivePanel: s.setActivePanel,
      setPanel: s.setPanel,
      setDetailsModal: s.setDetailsModal,
      detailsModal: s.detailsModal,
    }))
  );

  const { setNodeRef, isOver } = useDroppable({
    id: `panel-${panelId}`,
  });

  // Reset filter on navigation
  useEffect(() => {
    if (!panel) return;
    setFilterType(panelId, null);
    setFilter(panelId, "");
    setFilterActive(panelId, false);
  }, [panel?.path, panelId, setFilterType, setFilter, setFilterActive]);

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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Reaguj tylko jeśli ten panel jest aktywny
      if (activePanel !== panelId) return;

      const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (isInput) return;

      const target = panel.selected.length === 1
        ? panel.entries.find(e => e.path === panel.selected[0]) || null
        : null;

      const context: CommandContext = {
        panelId,
        target,
        selection: panel.selected,
      };

      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        commandRegistry.execute("fs.newFolder", context);
      } else if (e.ctrlKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        commandRegistry.execute("ui.selectAll", context);
      } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
        e.preventDefault();
        commandRegistry.execute("fs.copy", context);
      } else if (e.ctrlKey && e.key.toLowerCase() === "x") {
        e.preventDefault();
        commandRegistry.execute("fs.cut", context);
      } else if (e.ctrlKey && e.key.toLowerCase() === "v") {
        e.preventDefault();
        commandRegistry.execute("fs.paste", context);
      } else if (e.ctrlKey && (e.key === ">" || e.key === ".")) {
        e.preventDefault();
        if (panel.selected.length === 1) {
          commandRegistry.execute("core.openInOtherPanel", context);
        }
      } else if (e.ctrlKey && e.key === "ArrowRight") {
        e.preventDefault();
        commandRegistry.execute("ui.navigateRight", context);
      } else if (e.ctrlKey && e.key === "ArrowLeft") {
        e.preventDefault();
        commandRegistry.execute("ui.navigateLeft", context);
      } else if (e.ctrlKey && (e.key === "?" || e.key === "/")) {
        e.preventDefault();
        commandRegistry.execute("ui.splitPanel", context);
      } else if (e.ctrlKey && e.key.toLowerCase() === "q") {
        e.preventDefault();
        commandRegistry.execute("ui.toggleQuickView", context);
      } else if (e.key === " ") {
        e.preventDefault();
        commandRegistry.execute("core.quickLook", context);
      } else if (e.key === "Delete") {
        e.preventDefault();
        commandRegistry.execute("fs.delete", context);
      } else if (e.key === "F2") {
        e.preventDefault();
        commandRegistry.execute("fs.rename", context);
      } else if (e.altKey && e.key === "Enter") {
        e.preventDefault();
        commandRegistry.execute("ui.properties", context);
      } else if (e.key === "Enter" && panel.selected.length === 1 && !e.altKey) {
        // Core Open via Enter key is technically handleable via commandRegistry but we can just use it
        e.preventDefault();
        commandRegistry.execute("core.open", context);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [panelId, activePanel, panel]);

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



      {detailsModal && (
        <DetailsModal entry={detailsModal} onClose={() => setDetailsModal(null)} />
      )}
    </div >
  );
}
