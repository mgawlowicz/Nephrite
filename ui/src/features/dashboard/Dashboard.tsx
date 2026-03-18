import React, { useState } from "react";
import {
    DndContext,
    closestCenter,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
    DragOverlay,
    DragStartEvent,
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { restrictToVerticalAxis, restrictToParentElement } from "@dnd-kit/modifiers";

import styles from "./dashboard.module.css";
import { useAppStore } from "../../store/useAppStore";
import DrivesWidget from "./widgets/DrivesWidget";
import SmartCollectionsWidget from "./widgets/SmartCollectionsWidget";
import RecentWidget from "./widgets/RecentWidget";
import CollectionsWidget from "./widgets/CollectionsWidget";
import CloudWidget from "./widgets/CloudWidget";
import DevicesWidget from "./widgets/DevicesWidget";
import { ErrorBoundary } from "../../ui";

interface WidgetProps {
    id: string;
    isDragOverlay?: boolean;
}

const WIDGETS: Record<string, React.FC<WidgetProps>> = {
    collections: CollectionsWidget,
    drives: DrivesWidget,
    devices: DevicesWidget,
    cloud: CloudWidget,
    smart: SmartCollectionsWidget,
    recent: RecentWidget
};

export default function Dashboard() {
    const widgetOrder = useAppStore((state) => state.widgetOrder);
    const setWidgetOrder = useAppStore((state) => state.setWidgetOrder);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5, // Require 5px movement before dragging to prevent accidental drags
            },
        })
    );

    const [activeId, setActiveId] = useState<string | null>(null);

    const handleDragStart = React.useCallback((event: DragStartEvent) => {
        setActiveId(event.active.id as string);
    }, []);

    const handleDragEnd = React.useCallback((event: DragEndEvent) => {
        setActiveId(null);
        const { active, over } = event;

        if (over && active.id !== over.id) {
            const oldIndex = widgetOrder.indexOf(active.id as string);
            const newIndex = widgetOrder.indexOf(over.id as string);

            if (oldIndex !== -1 && newIndex !== -1) {
                setWidgetOrder(arrayMove(widgetOrder, oldIndex, newIndex));
            }
        }
    }, [widgetOrder, setWidgetOrder]);

    // Zabezpieczenie przed błędem jeśli ID nie istnieje w WIDGETS
    const ActiveWidgetComponent = activeId ? WIDGETS[activeId] : null;

    return (
        <div className={styles.dashboardContainer}>
            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            >
                <div className={styles.content}>
                    <SortableContext
                        items={widgetOrder}
                        strategy={verticalListSortingStrategy}
                    >
                        {widgetOrder.map((id) => {
                            const WidgetComponent = WIDGETS[id];
                            if (WidgetComponent === undefined) return null;

                            return (
                                <ErrorBoundary key={id} name={`Widget: ${id}`}>
                                    <WidgetComponent
                                        id={id}
                                    />
                                </ErrorBoundary>
                            );
                        })}
                    </SortableContext>
                </div>
                <DragOverlay>
                    {activeId && ActiveWidgetComponent ? (
                        <div style={{ pointerEvents: 'none' }}>
                            {/* Cień dla elementu podniesionego */}
                            <ActiveWidgetComponent id={activeId} isDragOverlay={true} />
                        </div>
                    ) : null}
                </DragOverlay>
            </DndContext>
        </div>
    );
}
