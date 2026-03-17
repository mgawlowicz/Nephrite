import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import styles from './tab-bar.module.css';
import CloseIcon from "/assets/outlined-icons/close.svg?react";

export interface TabItemProps {
    isActive: boolean;
    label: string;
    iconNode: React.ReactNode;
    onClick: () => void;
    onClose: (e: React.MouseEvent) => void;
    title?: string;
    isDragOverlay?: boolean;
    isPanelActive?: boolean;
}

export const TabItem = React.forwardRef<HTMLDivElement, TabItemProps & React.HTMLAttributes<HTMLDivElement>>(({
    isActive, label, iconNode, onClick, onClose, title, isDragOverlay, isPanelActive, style, ...rest
}, ref) => {
    return (
        <div
            ref={ref}
            style={style}
            {...rest}
            className={[
                styles.tab,
                isActive ? styles.active : "",
                isPanelActive ? styles.panelActive : "",
                isDragOverlay ? styles.dragOverlay : "",
            ].join(" ")}
            onClick={onClick}
            title={title}
        >
            <div className={styles.tabContent}>
                {iconNode}
                <span className={styles.tabName}>{label}</span>
            </div>
            <div
                className={styles.closeBtn}
                onPointerDown={(e) => {
                    // Prevent drag start on close button
                    e.stopPropagation();
                }}
                onClick={(e) => {
                    e.stopPropagation();
                    onClose(e);
                }}
            >
                <CloseIcon />
            </div>
        </div>
    );
});

export interface SortableTabProps extends TabItemProps {
    id: string;
    disabled?: boolean;
}

export function SortableTab(props: SortableTabProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging
    } = useSortable({
        id: props.id,
        disabled: props.disabled
    });

    const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition: isDragging ? 'none' : transition,
        zIndex: 1,
        ...(isDragging && {
            opacity: 0,
            visibility: 'hidden',
            pointerEvents: 'none',
        }),
    };

    return (
        <TabItem
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            {...props}
        />
    );
}
