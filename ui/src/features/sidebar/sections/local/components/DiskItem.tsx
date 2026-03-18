import React from "react";
import styles from "../../../common/sidebarShared.module.css";
import CaretIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import { SidebarTreeNode } from "../../../common/SidebarTreeNode";
import { DirectoryEntry } from "../../../../../ipc/types";
import { NavigationOptions } from "../../../../../store/types";
import { useSidebarTree } from "../../../hooks/useSidebarTree";

interface DiskItemProps {
    path: string;
    label: string;
    Icon: React.FC<React.SVGProps<SVGSVGElement>>;
    isActive: boolean;
    isExpanded: boolean;
    onExpand: (path: string) => void;
    onClick: (path: string, options?: NavigationOptions) => void;
    onContextMenu?: (e: React.MouseEvent) => void;
    selectionLabel: string | null;
    iconStyle?: React.CSSProperties;
}

export const DiskItem: React.FC<DiskItemProps> = React.memo(({
    path,
    label,
    Icon,
    isActive,
    isExpanded,
    onExpand,
    onClick,
    onContextMenu,
    selectionLabel,
    iconStyle
}) => {
    const { data: children } = useSidebarTree(path, isExpanded);
    return (
        <li className={styles.sidebarSectionItemWrapper}>
            <div
                className={`${styles.sidebarSectionItem} ${isActive ? styles.active : ""}`}
                onClick={(e) => onClick(path, { isMeta: e.ctrlKey || e.metaKey })}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        onClick(path);
                    } else if (e.key === " ") {
                        e.preventDefault();
                        onExpand(path);
                    }
                }}
                onContextMenu={onContextMenu}
                tabIndex={0}
                role="button"
                aria-expanded={isExpanded}
            >
                <CaretIcon
                    className={`${styles.sidebarSectionItemIconArrow} ${isExpanded ? styles.arrowDown : ""}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        onExpand(path);
                    }}
                />
                <Icon className={styles.sidebarSectionItemIcon} style={iconStyle} />
                <span className={styles.sidebarSectionItemLabel}>
                    {label}
                </span>
                {selectionLabel && (
                    <span className={styles.selectionLabel}>
                        {selectionLabel}
                    </span>
                )}
            </div>
            {isExpanded && children && (
                <div className={styles.expandedContent}>
                    <ul className={styles.childList}>
                        {children.map((entry) => (
                            <SidebarTreeNode
                                key={entry.path}
                                entry={entry}
                                onItemClick={onClick}
                            />
                        ))}
                    </ul>
                </div>
            )}
        </li>
    );
});
