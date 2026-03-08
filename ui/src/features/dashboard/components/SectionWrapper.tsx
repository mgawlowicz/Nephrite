import React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import styles from "./SectionWrapper.module.css";
import { useAppStore } from "../../../store/useAppStore";

interface SectionWrapperProps {
    id: string; // Used for drag and drop
    color?: string;
    title: string;
    defaultCollapsed?: boolean;
    children: React.ReactNode;
    flex?: number;
    isDragOverlay?: boolean;
}

export default function SectionWrapper({
    id, color, title, defaultCollapsed = false, children, flex,
    isDragOverlay = false
}: SectionWrapperProps) {
    const isCollapsedInStore = useAppStore((state) => state.collapsedWidgets[id]);
    const toggleWidgetCollapsed = useAppStore((state) => state.toggleWidgetCollapsed);

    // If not set in store yet, use defaultCollapsed
    const collapsed = isCollapsedInStore ?? defaultCollapsed;

    const handleToggle = () => toggleWidgetCollapsed(id);

    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({ id });

    const style = {
        transform: CSS.Transform.toString(transform),
        // Disable transitions for the element being dragged to prevent it from animating 
        // behind the ghost during fast sorting, which causes the "double element" flicker.
        transition: isDragging ? 'none' : transition,
        flex,
        zIndex: isDragOverlay ? 999 : isDragging ? 2 : 1,
        // Completely hide the source element. visibility: hidden keeps the space, 
        // opacity: 0 ensures it's not rendered in any layer.
        visibility: (isDragging && !isDragOverlay ? 'hidden' : 'visible') as React.CSSProperties['visibility'],
        opacity: isDragging && !isDragOverlay ? 0 : 1,
        pointerEvents: (isDragging && !isDragOverlay ? 'none' : 'auto') as React.CSSProperties['pointerEvents'],
    };

    return (
        <div
            ref={setNodeRef}
            className={`${styles.section} ${isDragOverlay ? styles.dragOverlay : ''}`}
            style={style}
            data-widget-id={id}
        >
            <div className={styles.sectionHeader}>
                {color && <div className={styles.sectionHeaderIcon} style={{ backgroundColor: color }} />}
                <span
                    className={styles.sectionHeaderLabel}
                    onClick={handleToggle}
                >
                    {title}
                </span>
                <div className={styles.sectionHeaderActions}>
                    <div
                        className={styles.dragHandle}
                        {...attributes}
                        {...listeners}
                        title="Drag to reorder"
                        style={{ touchAction: "none" }} // Ważne dla płynnego pointer event na niektórych ekranach
                    />
                    <button
                        className={styles.chevronBtn}
                        onClick={handleToggle}
                        title={collapsed ? "Expand" : "Collapse"}
                    >
                        <div className={`${styles.chevronIcon} ${collapsed ? styles.rotated : ""}`} />
                    </button>
                </div>
            </div>
            <div className={`${styles.sectionContent} ${collapsed ? styles.hidden : ""}`}>
                <div className={styles.sectionContentInner}>
                    {children}
                </div>
            </div>
        </div>
    );
}
