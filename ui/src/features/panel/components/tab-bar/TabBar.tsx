import React, { useState, useRef, useEffect } from "react";
import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
    DragOverlay,
    DragStartEvent,
    DragMoveEvent,
    Modifier
} from "@dnd-kit/core";
import {
    SortableContext,
    horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers";

import styles from "./tab-bar.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import HouseIcon from "/assets/outlined-icons/new-icons/house-fill.svg?react";
import FileIcon from "/assets/outlined-icons/new-icons/file-fill.svg?react";
import FileTextIcon from "/assets/outlined-icons/new-icons/file-text-fill.svg?react";
import { usePanelActions } from "../../hooks/usePanelActions";
import { SortableTab, TabItem } from "./SortableTab";

interface TabBarProps {
    panelId: string;
}

import { useShallow } from "zustand/react/shallow";
import { AppState, Tab, getOtherPanelId } from "../../../../store/types";

export const TabBar: React.FC<TabBarProps> = ({ panelId }) => {
    const {
        panel,
        closeTab,
        moveTab,
        connections,
        collections
    } = useAppStore(
        useShallow((s: AppState) => ({
            panel: s.panels[panelId],
            closeTab: s.closeTab,
            moveTab: s.moveTab,
            connections: s.connections,
            collections: s.collections
        }))
    );

    const { addTabAndNavigate, switchTabAndNavigate } = usePanelActions(panelId);

    const [activeId, setActiveId] = useState<string | null>(null);
    const plusBtnRef = useRef<HTMLButtonElement>(null);

    const getFolderName = (tab: Tab, index: number) => {
        // If this tab is in quick-view, show the previewed file name
        if (tab.viewMode === "quick-view") {
            const state = useAppStore.getState();
            const otherPanelId = getOtherPanelId(state, panelId);
            const otherPanel = state.panels[otherPanelId];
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

            // If it's the root of a connection (only ID segment)
            if (segments.length === 1) {
                const connId = segments[0];
                const conn = connections.find(c => c.id === connId);
                return conn ? `FTP: ${conn.label}` : `FTP: ${connId}`;
            }

            // Otherwise, return the last segment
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

    const getIconNode = (tab: Tab) => {
        if (tab.viewMode === "quick-view") {
            const state = useAppStore.getState();
            const otherPanelId = getOtherPanelId(state, panelId);
            const otherPanel = state.panels[otherPanelId];
            const previewPath = otherPanel?.selected[0];
            
            if (previewPath) {
                const ext = previewPath.split('.').pop()?.toLowerCase() || '';
                if (['txt', 'md', 'json', 'ts', 'tsx', 'js', 'jsx', 'rs', 'toml'].includes(ext)) {
                    return <FileTextIcon className={styles.tabIcon} />;
                }
                return <FileIcon className={styles.tabIcon} />;
            }
            return <FileIcon className={styles.tabIcon} />;
        }

        if (!tab.path || tab.path === "") {
            return <HouseIcon className={styles.tabIcon} />;
        } else if (tab.path.startsWith("vfs://collection/")) {
            const id = tab.path.slice(17);
            const currentCollection = collections.find((c) => c.id === id);
            if (currentCollection && currentCollection.icon) {
                return (
                    <div
                        className={styles.tabIcon}
                        style={{
                            backgroundColor: currentCollection.color || "currentColor",
                            WebkitMaskImage: `url(${currentCollection.icon})`,
                            maskImage: `url(${currentCollection.icon})`,
                            WebkitMaskRepeat: "no-repeat",
                            maskRepeat: "no-repeat",
                            WebkitMaskSize: "contain",
                            maskSize: "contain",
                            width: "16px",
                            height: "16px",
                            display: "inline-block"
                        }}
                    />
                );
            }
            return <FolderIcon className={styles.tabIcon} />;
        } else {
            return <FolderIcon className={styles.tabIcon} />;
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5,
            },
        })
    );

    const handleDragStart = (event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    };

    const scrollAreaRef = useRef<HTMLDivElement>(null);

    // Effect to scroll to end when a new tab is added
    useEffect(() => {
        if (scrollAreaRef.current) {
            const scrollArea = scrollAreaRef.current;
            // Use requestAnimationFrame to ensure DOM is updated
            requestAnimationFrame(() => {
                scrollArea.scrollTo({
                    left: scrollArea.scrollWidth,
                    behavior: 'smooth'
                });
            });
        }
    }, [panel.tabs.length]);

    const restrictToBoundary: Modifier = ({ transform, draggingNodeRect, containerNodeRect }) => {
        if (!containerNodeRect || !draggingNodeRect || !plusBtnRef.current) return transform;

        // The absolute limit is the right edge of the TabBar minus the plus button width
        const plusWidth = plusBtnRef.current.offsetWidth + 2;
        const parentLeft = containerNodeRect.left;
        const parentRight = containerNodeRect.left + containerNodeRect.width;
        const limitRight = parentRight - plusWidth;

        // ghost position in screen space
        const ghostLeft = draggingNodeRect.left + transform.x;
        const ghostRight = ghostLeft + draggingNodeRect.width;

        let newX = transform.x;

        // Block right
        if (ghostRight > limitRight) {
            newX = limitRight - draggingNodeRect.left - draggingNodeRect.width;
        }

        // Block left
        if (ghostLeft < parentLeft) {
            newX = parentLeft - draggingNodeRect.left;
        }

        return { ...transform, x: newX };
    };

    const handleDragMove = (event: DragMoveEvent) => {
        if (!plusBtnRef.current || !event.active.rect.current || !scrollAreaRef.current) return;

        const { active } = event;
        const activeRect = active.rect.current.translated;
        const stickyContainer = plusBtnRef.current.parentElement;
        const scrollArea = scrollAreaRef.current;
        const tabBar = scrollArea.parentElement;

        if (activeRect && scrollArea && tabBar && stickyContainer) {
            const ghostRight = activeRect.left + activeRect.width;
            const scrollRect = scrollArea.getBoundingClientRect();
            const tabBarRect = tabBar.getBoundingClientRect();

            // 1. Auto-scroll logic
            const threshold = 60;
            if (activeRect.right > scrollRect.right - threshold) {
                scrollArea.scrollLeft += 8;
            } else if (activeRect.left < scrollRect.left + threshold) {
                scrollArea.scrollLeft -= 8;
            }

            // 2. Plus button push logic
            // Measure where the container would be without the push transform
            const style = window.getComputedStyle(stickyContainer);
            const matrix = new WebKitCSSMatrix(style.transform);
            const currentLeft = stickyContainer.getBoundingClientRect().left - matrix.m41;

            // If ghost hits the plus button's natural position
            const targetShift = ghostRight - currentLeft;

            if (targetShift > 0) {
                const maxAllowedRight = tabBarRect.right;
                const maxShift = maxAllowedRight - (currentLeft + stickyContainer.offsetWidth);
                const finalShift = Math.max(0, Math.min(targetShift, maxShift));
                stickyContainer.style.transform = `translateX(${finalShift}px)`;
            } else {
                stickyContainer.style.transform = 'none';
            }
        }
    };

    const handleDragEnd = (event: DragEndEvent) => {
        setActiveId(null);
        if (plusBtnRef.current && plusBtnRef.current.parentElement) {
            plusBtnRef.current.parentElement.style.transform = 'none';
        }

        const { active, over } = event;

        if (over && active.id !== over.id) {
            const oldIndex = panel.tabs.findIndex((tab) => tab.id === active.id);
            const newIndex = panel.tabs.findIndex((tab) => tab.id === over.id);

            if (oldIndex !== -1 && newIndex !== -1) {
                moveTab(panelId, oldIndex, newIndex);
            }
        }
    };

    const activeTab = panel.tabs.find((t) => t.id === activeId);

    // Mouse wheel helper for horizontal scroll
    const handleWheel = (e: React.WheelEvent) => {
        if (scrollAreaRef.current) {
            scrollAreaRef.current.scrollLeft += e.deltaY;
        }
    };

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragMove={handleDragMove}
            onDragEnd={handleDragEnd}
            modifiers={[restrictToHorizontalAxis, restrictToBoundary]}
        >
            <div className={[styles.tabBar, activeId ? styles.dragging : ""].join(" ")}>
                <div
                    ref={scrollAreaRef}
                    className={styles.scrollArea}
                    onWheel={handleWheel}
                >
                    <SortableContext
                        items={panel.tabs.map(t => t.id)}
                        strategy={horizontalListSortingStrategy}
                    >
                        {panel.tabs.map((tab, index) => (
                            <SortableTab
                                key={tab.id}
                                id={tab.id}
                                isActive={panel.activeTabIndex === index}
                                label={getFolderName(tab, index)}
                                iconNode={getIconNode(tab)}
                                onClick={() => switchTabAndNavigate(index)}
                                onClose={(e) => closeTab(panelId, index)}
                                title={tab.path}
                                disabled={panel.tabs.length <= 1}
                            />
                        ))}
                    </SortableContext>

                    <div className={styles.stickyContainer}>
                        <button
                            ref={plusBtnRef}
                            className={styles.addTabBtn}
                            onClick={() => addTabAndNavigate()}
                            title="New Tab"
                        >
                            <PlusIcon />
                        </button>
                    </div>
                </div>
            </div>

            <DragOverlay dropAnimation={null}>
                {activeId && activeTab ? (
                    <div style={{ pointerEvents: 'none' }}>
                        <TabItem
                            isActive={panel.activeTabIndex === panel.tabs.indexOf(activeTab)}
                            label={getFolderName(activeTab, panel.tabs.indexOf(activeTab))}
                            iconNode={getIconNode(activeTab)}
                            onClick={() => { }}
                            onClose={() => { }}
                            isDragOverlay={true}
                        />
                    </div>
                ) : null}
            </DragOverlay>
        </DndContext>
    );
};