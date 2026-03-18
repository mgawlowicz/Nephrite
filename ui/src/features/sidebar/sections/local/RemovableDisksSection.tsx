import React from "react";
import styles from "../../common/sidebarShared.module.css";
import UsbIcon from "/assets/outlined-icons/new-icons/usb-fill.svg?react";
import { DiskItem } from "./components/DiskItem";
import { DiskInfo } from "../../../../ipc/types";
import { DirectoryEntry } from "../../../../ipc/types";

interface RemovableDisksSectionProps {
    disks: DiskInfo[];
    expandedPaths: Record<string, boolean>;
    onExpand: (path: string) => void;
    onClick: (path: string, options?: { isMeta?: boolean }) => void;
    onContextMenu: (e: React.MouseEvent, disk: DiskInfo) => void;
    isPathActive: (path: string) => boolean;
    getPathLabel: (path: string) => string | null;
}

export const RemovableDisksSection: React.FC<RemovableDisksSectionProps> = ({
    disks,
    expandedPaths,
    onExpand,
    onClick,
    onContextMenu,
    isPathActive,
    getPathLabel
}) => {
    const removableDisks = disks.filter(d => d.removable);
    if (removableDisks.length === 0) return null;

    return (
        <>
            <div className={styles.subsectionLabel}>Removable</div>
            {removableDisks.map((d) => (
                <DiskItem
                    key={d.mount_point}
                    path={d.mount_point}
                    label={`USB (${d.short_label})`}
                    Icon={UsbIcon}
                    iconStyle={{ color: "#F59E0B" }}
                    isActive={isPathActive(d.mount_point)}
                    isExpanded={!!expandedPaths[d.mount_point]}
                    onExpand={onExpand}
                    onClick={onClick}
                    selectionLabel={getPathLabel(d.mount_point)}
                    onContextMenu={(e) => onContextMenu(e, d)}
                />
            ))}
        </>
    );
};
