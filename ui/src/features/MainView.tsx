import React, { useRef, useState } from "react";
import Panel from "./panel/Panel";
import styles from "./main-view.module.css";
import { useAppStore } from "../store/useAppStore";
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
  useDroppable,
} from "@dnd-kit/core";
import { TabItem } from "./panel/components/tab-bar/SortableTab";
import { TabIcon } from "./panel/components/tab-bar/TabIcon";
import { getTabLabel } from "../utils/tabUtils";
import { Tab } from "../store/types";

import { useShallow } from "zustand/react/shallow";
export default function MainView() {
  const { layout, panels, moveTab, moveTabToPanel, moveTabToNewPanel, connections, collections } = useAppStore(
    useShallow(state => ({
      layout: state.layout,
      panels: state.panels,
      moveTab: state.moveTab,
      moveTabToPanel: state.moveTabToPanel,
      moveTabToNewPanel: state.moveTabToNewPanel,
      connections: state.connections,
      collections: state.collections,
    }))
  );
  const groupRef = useRef<GroupImperativeHandle>(null);

  const [activeTabId, setActiveTabId] = useState<string | null>(null);
  const [activePanelId, setActivePanelId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
        activationConstraint: {
            distance: 5,
        },
    })
  );

  const resetLayout = () => {
    if (groupRef.current && layout.length === 2) {
      const newLayout = {
        [layout[0]]: 50,
        [layout[1]]: 50,
      };
      groupRef.current.setLayout(newLayout);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    setActiveTabId(active.id as string);
    // Find which panel this tab belongs to
    for (const panelId of layout) {
      if (panels[panelId].tabs.some(t => t.id === active.id)) {
        setActivePanelId(panelId);
        break;
      }
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTabId(null);
    setActivePanelId(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    // Find source panel and index
    let srcPanelId = "";
    let srcIndex = -1;
    for (const pid of layout) {
      const idx = panels[pid].tabs.findIndex(t => t.id === activeId);
      if (idx !== -1) {
        srcPanelId = pid;
        srcIndex = idx;
        break;
      }
    }

    // Find destination panel and index
    let destPanelId = "";
    let destIndex = -1;

    // 1. Check if dropped over a specific tab (reordering/inserting)
    for (const pid of layout) {
      const idx = panels[pid].tabs.findIndex(t => t.id === overId);
      if (idx !== -1) {
        destPanelId = pid;
        destIndex = idx;
        break;
      }
    }

    // 2. Check if dropped over a tab bar container (appending to tabs)
    if (destPanelId === "" && overId.startsWith("tabbar-")) {
        destPanelId = overId.replace("tabbar-", "");
        destIndex = panels[destPanelId].tabs.length;
    }

    // 3. Check if dropped over a main panel area (appending to tabs)
    if (destPanelId === "" && overId && (layout.includes(overId as string) || Object.keys(panels).includes(overId as string))) {
        destPanelId = overId as string;
        destIndex = panels[destPanelId].tabs.length;
    }

    if (srcPanelId && destPanelId !== "") {
      if (srcPanelId === destPanelId) {
        if (srcIndex !== destIndex) {
          moveTab(srcPanelId, srcIndex, destIndex);
        }
      } else {
        moveTabToPanel(srcPanelId, destPanelId, srcIndex, destIndex);
      }
    } else if (srcPanelId && typeof overId === 'string' && overId.startsWith("split-")) {
        const parts = overId.split("-");
        const position = parts[parts.length - 1] as 'left' | 'right';
        moveTabToNewPanel(srcPanelId, srcIndex, position);
    }
  };

  const getActiveTab = () => {
    if (!activeTabId || !activePanelId) return null;
    return panels[activePanelId].tabs.find(t => t.id === activeTabId);
  };

  const activeTab = getActiveTab();


  return (
    <DndContext
      sensors={sensors}
      collisionDetection={rectIntersection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      accessibility={{
        screenReaderInstructions: {
          draggable: "",
        },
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
        {activeTabId && activeTab && activePanelId ? (
          <div style={{ pointerEvents: 'none' }}>
            <TabItem
              isActive={panels[activePanelId].activeTabIndex === panels[activePanelId].tabs.indexOf(activeTab)}
              isPanelActive={useAppStore.getState().activePanel === activePanelId}
              label={getTabLabel(activeTab, activePanelId, useAppStore.getState())}
              iconNode={<TabIcon tab={activeTab} panelId={activePanelId} />}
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
