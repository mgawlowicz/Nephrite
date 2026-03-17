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
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import { getTabLabel } from "../../../../utils/tabUtils";
import { usePanelActions } from "../../hooks/usePanelActions";
import { SortableTab } from "./SortableTab";
import { TabIcon } from "./TabIcon";

interface TabBarProps {
    panelId: string;
}

import { useShallow } from "zustand/react/shallow";
import { AppState, Tab, getOtherPanelId } from "../../../../store/types";

export const TabBar: React.FC<TabBarProps> = ({ panelId }) => {
    const {
        panel,
        activePanel,
        closeTab
    } = useAppStore(
        useShallow((s: AppState) => ({
        panel: s.panels[panelId],
        activePanel: s.activePanel,
        closeTab: s.closeTab,
    }))
);

    const isPanelActive = activePanel === panelId;

    const { addTabAndNavigate, switchTabAndNavigate } = usePanelActions(panelId);
    const plusBtnRef = useRef<HTMLButtonElement>(null);
    const scrollAreaRef = useRef<HTMLDivElement>(null);

    const { setNodeRef, isOver } = useDroppable({
        id: `tabbar-${panelId}`,
    });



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
                            label={getTabLabel(tab, panelId, useAppStore.getState())}
                            iconNode={<TabIcon tab={tab} panelId={panelId} />}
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