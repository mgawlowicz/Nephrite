import React, { useRef, useState, useCallback, useMemo } from "react";
import Panel from "../panel/Panel";
import styles from "./main-view.module.css";
import { useAppStore } from "../../store/useAppStore";
import { 
  Group as PanelGroup, 
  Panel as ResizablePanel, 
  Separator as PanelResizeHandle,
  GroupImperativeHandle
} from "react-resizable-panels";
import {
  DndContext,
  rectIntersection,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
} from "@dnd-kit/core";
import { TabItem } from "../panel/components/tab-bar/SortableTab";
import { TabIcon } from "../panel/components/tab-bar/TabIcon";
import { getTabLabel } from "../../utils/tabUtils";
import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../store/types";

export default function MainView() {
  const { 
    layout, 
    panels, 
    activePanelId: storeActivePanelId,
    moveTab, 
    moveTabToPanel, 
    moveTabToNewPanel 
  } = useAppStore(
    useShallow((s: AppState) => ({
      layout: s.layout,
      panels: s.panels,
      activePanelId: s.activePanel,
      moveTab: s.moveTab,
      moveTabToPanel: s.moveTabToPanel,
      moveTabToNewPanel: s.moveTabToNewPanel
    }))
  );

  const groupRef = useRef<GroupImperativeHandle>(null);

  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [sourcePanelId, setSourcePanelId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
        activationConstraint: {
            distance: 5,
        },
    })
  );

  const resetLayout = useCallback(() => {
    if (groupRef.current && layout.length === 2) {
      const newLayout = {
        [layout[0]]: 50,
        [layout[1]]: 50,
      };
      groupRef.current.setLayout(newLayout);
    }
  }, [layout]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const tabId = active.id as string;
    setActiveTabId(tabId);
    
    // Find which panel this tab belongs to
    for (const panelId of layout) {
      if (panels[panelId]?.tabs.some(t => t.id === tabId)) {
        setSourcePanelId(panelId);
        break;
      }
    }
  }, [layout, panels]);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTabId(null);
    setSourcePanelId(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find source panel and index
    let srcPanelId = "";
    let srcIndex = -1;
    for (const pid of layout) {
      const idx = panels[pid]?.tabs.findIndex(t => t.id === activeId);
      if (idx !== -1) {
        srcPanelId = pid;
        srcIndex = idx;
        break;
      }
    }

    if (!srcPanelId) return;

    // Find destination panel and index
    let destPanelId = "";
    let destIndex = -1;

    // 1. Check if dropped over a specific tab (reordering/inserting)
    for (const pid of layout) {
      const idx = panels[pid]?.tabs.findIndex(t => t.id === overId);
      if (idx !== -1) {
        destPanelId = pid;
        destIndex = idx;
        break;
      }
    }

    // 2. Check if dropped over a tab bar container (appending to tabs)
    if (destPanelId === "" && overId.startsWith("tabbar-")) {
        destPanelId = overId.replace("tabbar-", "");
        destIndex = panels[destPanelId]?.tabs.length || 0;
    }

    // 3. Check if dropped over a main panel area (appending to tabs)
    if (destPanelId === "" && overId && (layout.includes(overId) || !!panels[overId])) {
        destPanelId = overId;
        destIndex = panels[destPanelId]?.tabs.length || 0;
    }

    if (destPanelId !== "") {
      if (srcPanelId === destPanelId) {
        if (srcIndex !== destIndex) {
          moveTab(srcPanelId, srcIndex, destIndex);
        }
      } else {
        moveTabToPanel(srcPanelId, destPanelId, srcIndex, destIndex);
      }
    } else if (overId.startsWith("split-")) {
        const parts = overId.split("-");
        const position = parts[parts.length - 1] as 'left' | 'right';
        moveTabToNewPanel(srcPanelId, srcIndex, position);
    }
  }, [layout, panels, moveTab, moveTabToPanel, moveTabToNewPanel]);

  const activeTabData = useMemo(() => {
    if (!activeTabId || !sourcePanelId) return null;
    return panels[sourcePanelId]?.tabs.find(t => t.id === activeTabId) || null;
  }, [activeTabId, sourcePanelId, panels]);

  // For DragOverlay rendering
  const store = useAppStore(); // Need access for getTabLabel helper

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={rectIntersection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: "" },
        announcements: {
          onDragStart: () => "",
          onDragEnd: () => "",
          onDragCancel: () => "",
          onDragOver: () => "",
        },
      }}
    >
      <div className={styles.mainView}>
        <PanelGroup orientation="horizontal" groupRef={groupRef}>
          {layout.map((panelId, colIdx) => (
            <React.Fragment key={panelId}>
              {colIdx > 0 && (
                <PanelResizeHandle 
                  className={styles.resizeHandle}
                  onDoubleClick={resetLayout}
                >
                  <div className={styles.accentLine} />
                </PanelResizeHandle>
              )}
              <ResizablePanel 
                key={panelId}
                id={panelId}
                defaultSize={100 / layout.length} 
                minSize={10} 
              >
                <Panel panelId={panelId} />
              </ResizablePanel>
            </React.Fragment>
          ))}
        </PanelGroup>
      </div>

      <DragOverlay dropAnimation={null} zIndex={1000000}>
        {activeTabId && activeTabData && sourcePanelId ? (
          <div style={{ pointerEvents: 'none' }}>
            <TabItem
              isActive={panels[sourcePanelId]?.activeTabIndex === panels[sourcePanelId]?.tabs.indexOf(activeTabData)}
              isPanelActive={storeActivePanelId === sourcePanelId}
              label={getTabLabel(activeTabData, sourcePanelId, store)}
              iconNode={<TabIcon tab={activeTabData} panelId={sourcePanelId} />}
              onClick={() => { }}
              onClose={() => { }}
              isDragOverlay={true}
            />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
