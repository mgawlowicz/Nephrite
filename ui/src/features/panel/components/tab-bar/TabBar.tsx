import React, { useRef, useEffect } from "react";
import {
    useDroppable
} from "@dnd-kit/core";
import {
    SortableContext,
    horizontalListSortingStrategy,
} from "@dnd-kit/sortable";

import styles from "./tab-bar.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import HouseIcon from "/assets/outlined-icons/new-icons/house-fill.svg?react";
import FileIcon from "/assets/outlined-icons/new-icons/file-fill.svg?react";
import FileTextIcon from "/assets/outlined-icons/new-icons/file-text-fill.svg?react";
import { usePanelActions } from "../../hooks/usePanelActions";
import { SortableTab } from "./SortableTab";

interface TabBarProps {
    panelId: string;
}

import { useShallow } from "zustand/react/shallow";
import { AppState, Tab, getOtherPanelId } from "../../../../store/types";

export const TabBar: React.FC<TabBarProps> = ({ panelId }) => {
    const {
        panel,
        activePanel,
        closeTab,
        connections,
        collections
    } = useAppStore(
        useShallow((s: AppState) => ({
            panel: s.panels[panelId],
            activePanel: s.activePanel,
            closeTab: s.closeTab,
            connections: s.connections,
            collections: s.collections
        }))
    );

    const isPanelActive = activePanel === panelId;

    const { addTabAndNavigate, switchTabAndNavigate } = usePanelActions(panelId);
    const plusBtnRef = useRef<HTMLButtonElement>(null);
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    const { setNodeRef, isOver } = useDroppable({
        id: `tabbar-${panelId}`,
    });

    const getFolderName = (tab: Tab, index: number) => {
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

    // Effect to scroll to end when a new tab is added
    useEffect(() => {
        if (scrollAreaRef.current) {
            const scrollArea = scrollAreaRef.current;
            requestAnimationFrame(() => {
                scrollArea.scrollTo({
                    left: scrollArea.scrollWidth,
                    behavior: 'smooth'
                });
            });
        }
    }, [panel.tabs.length]);

    const handleWheel = (e: React.WheelEvent) => {
        if (scrollAreaRef.current) {
            scrollAreaRef.current.scrollLeft += e.deltaY;
        }
    };

    return (
        <div className={[styles.tabBar, isOver ? styles.isOver : ""].join(" ")} ref={setNodeRef}>
            <div
                ref={scrollAreaRef}
                className={styles.scrollArea}
                onWheel={handleWheel}
            >
                <SortableContext
                    id={panelId}
                    items={panel.tabs.map(t => t.id)}
                    strategy={horizontalListSortingStrategy}
                >
                    {panel.tabs.map((tab, index) => (
                        <SortableTab
                            key={tab.id}
                            id={tab.id}
                            isActive={panel.activeTabIndex === index}
                            isPanelActive={isPanelActive}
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
    );
};