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
} from "@dnd-kit/core";
import { TabItem } from "./panel/components/tab-bar/SortableTab";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import HouseIcon from "/assets/outlined-icons/new-icons/house-fill.svg?react";
import FileIcon from "/assets/outlined-icons/new-icons/file-fill.svg?react";
import FileTextIcon from "/assets/outlined-icons/new-icons/file-text-fill.svg?react";
import { Tab } from "../store/types";

import { useShallow } from "zustand/react/shallow";
import { createPortal } from "react-dom";
import tabStyles from "./panel/components/tab-bar/tab-bar.module.css"; // Assuming tabStyles is needed for the DragOverlay content

export default function MainView() {
  const { layout, panels, moveTab, moveTabToPanel, connections, collections } = useAppStore(
    useShallow(state => ({
      layout: state.layout,
      panels: state.panels,
      moveTab: state.moveTab,
      moveTabToPanel: state.moveTabToPanel,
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
    if (destPanelId === "" && overId.startsWith("panel-")) {
        destPanelId = overId.replace("panel-", "");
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
    }
  };

  const getActiveTab = () => {
    if (!activeTabId || !activePanelId) return null;
    return panels[activePanelId].tabs.find(t => t.id === activeTabId);
  };

  const activeTab = getActiveTab();

  const getFolderName = (tab: Tab, panelId: string) => {
    if (tab.viewMode === "quick-view") {
        const otherPanelId = layout.length > 1 ? layout.find(id => id !== panelId) : panelId;
        const otherPanel = otherPanelId ? panels[otherPanelId] : null;
        const previewPath = otherPanel?.selected[0];
        if (previewPath) {
            return previewPath.split(/[\\\/]/).pop() || "Quick View";
        }
        return "Quick View";
    }

    const path = tab.path;
    if (!path || path === "") return "Home";

    if (path.startsWith("ftp://")) {
        const pathWithoutScheme = path.slice(6);
        const segments = pathWithoutScheme.split("/").filter(Boolean);
        if (segments.length === 0) return "FTP";
        if (segments.length === 1) {
            const connId = segments[0];
            const conn = connections.find(c => c.id === connId);
            return conn ? `FTP: ${conn.label}` : `FTP: ${connId}`;
        }
        return segments[segments.length - 1];
    }

    if (path.startsWith("vfs://collection/")) {
        const id = path.slice(17);
        const col = collections.find(c => c.id === id);
        return col ? col.label : `Collection`;
    }

    const cleanPath = path.replace(/[\\\/]$/, "");
    const parts = cleanPath.split(/[\\\/]/);
    return parts[parts.length - 1] || path;
  };

  const getIconNode = (tab: Tab, panelId: string) => {
    if (tab.viewMode === "quick-view") {
        const otherPanelId = layout.length > 1 ? layout.find(id => id !== panelId) : panelId;
        const otherPanel = otherPanelId ? panels[otherPanelId] : null;
        const previewPath = otherPanel?.selected[0];
        
        if (previewPath) {
            const ext = previewPath.split('.').pop()?.toLowerCase() || '';
            if (['txt', 'md', 'json', 'ts', 'tsx', 'js', 'jsx', 'rs', 'toml'].includes(ext)) {
                return <FileTextIcon style={{ width: 14, height: 14, marginRight: 6, opacity: 0.7 }} />;
            }
            return <FileIcon style={{ width: 14, height: 14, marginRight: 6, opacity: 0.7 }} />;
        }
        return <FileIcon style={{ width: 14, height: 14, marginRight: 6, opacity: 0.7 }} />;
    }

    if (!tab.path || tab.path === "") {
        return <HouseIcon style={{ width: 14, height: 14, marginRight: 6, opacity: 0.7 }} />;
    } else if (tab.path.startsWith("vfs://collection/")) {
        const id = tab.path.slice(17);
        const currentCollection = collections.find((c) => c.id === id);
        if (currentCollection && currentCollection.icon) {
            return (
                <div
                    style={{
                        backgroundColor: currentCollection.color || "currentColor",
                        WebkitMaskImage: `url(${currentCollection.icon})`,
                        maskImage: `url(${currentCollection.icon})`,
                        WebkitMaskRepeat: "no-repeat",
                        maskRepeat: "no-repeat",
                        WebkitMaskSize: "contain",
                        maskSize: "contain",
                        width: "14px",
                        height: "14px",
                        marginRight: "6px",
                        display: "inline-block",
                        opacity: 0.7
                    }}
                />
            );
        }
        return <FolderIcon style={{ width: 14, height: 14, marginRight: 6, opacity: 0.7 }} />;
    } else {
        return <FolderIcon style={{ width: 14, height: 14, marginRight: 6, opacity: 0.7 }} />;
    }
  };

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
              label={getFolderName(activeTab, activePanelId)}
              iconNode={getIconNode(activeTab, activePanelId)}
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
