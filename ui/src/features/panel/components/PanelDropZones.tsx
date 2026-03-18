import React from "react";
import styles from "../panel.module.css";
import { useDroppable, useDndContext } from "@dnd-kit/core";

interface SplitDropZoneProps {
    panelId: string;
    position: 'left' | 'right' | 'full';
    variant?: 'split' | 'move';
}

const SplitDropZone = ({ panelId, position, variant = 'split' }: SplitDropZoneProps) => {
    const { active } = useDndContext();
    const { setNodeRef, isOver } = useDroppable({
        id: variant === 'move' ? panelId : `split-${panelId}-${position}`,
    });

    return (
        <div
            ref={setNodeRef}
            className={[
                styles.splitDropZone,
                position === 'left' ? styles.splitLeft : position === 'right' ? styles.splitRight : styles.splitFull,
                isOver ? styles.isOverSplit : "",
                active ? styles.isDraggingActive : ""
            ].join(" ")}
        >
            <div className={styles.splitIndicator} />
        </div>
    );
};

interface PanelDropZonesProps {
    panelId: string;
    layoutLength: number;
}

export const PanelDropZones: React.FC<PanelDropZonesProps> = ({ panelId, layoutLength }) => {
    return (
        <>
            {layoutLength < 2 ? (
                <>
                    <SplitDropZone panelId={panelId} position="left" variant="split" />
                    <SplitDropZone panelId={panelId} position="right" variant="split" />
                </>
            ) : (
                <SplitDropZone panelId={panelId} position="full" variant="move" />
            )}
        </>
    );
};
