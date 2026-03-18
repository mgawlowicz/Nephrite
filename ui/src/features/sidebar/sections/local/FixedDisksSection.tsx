import React from "react";
import styles from "../../common/sidebarShared.module.css";
import HardDriveIcon from "/assets/outlined-icons/new-icons/hard-drive-fill.svg?react";
import { DiskItem } from "./components/DiskItem";
import { DiskInfo } from "../../../../ipc/types";
import { DirectoryEntry } from "../../../../ipc/types";

interface FixedDisksSectionProps {
    disks: DiskInfo[];
    expandedPaths: Record<string, boolean>;
    onExpand: (path: string) => void;
    onClick: (path: string, options?: { isMeta?: boolean }) => void;
    onContextMenu: (e: React.MouseEvent, disk: DiskInfo) => void;
    isPathActive: (path: string) => boolean;
    getPathLabel: (path: string) => string | null;
}

export const FixedDisksSection: React.FC<FixedDisksSectionProps> = ({
    disks,
    expandedPaths,
    onExpand,
    onClick,
    onContextMenu,
    isPathActive,
    getPathLabel
}) => {
    const fixedDisks = disks.filter(d => !d.removable);
    if (fixedDisks.length === 0) return null;

    return (
        <>
            <div className={styles.subsectionLabel}>Fixed</div>
            {fixedDisks.map((d) => (
                <DiskItem
                    key={d.mount_point}
                    path={d.mount_point}
                    label={`Disk (${d.short_label})`}
                    Icon={HardDriveIcon}
                    iconStyle={{ color: "#3B82F6" }}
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
