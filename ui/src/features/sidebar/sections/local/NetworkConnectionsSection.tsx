import React from "react";
import styles from "../../common/sidebarShared.module.css";
import DatabaseIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react";
import { DiskItem } from "./components/DiskItem";
import { ConnectionProfile } from "../../../../ipc/types";
import { DirectoryEntry } from "../../../../ipc/types";

interface NetworkConnectionsSectionProps {
    connections: ConnectionProfile[];
    expandedPaths: Record<string, boolean>;
    onExpand: (path: string) => void;
    onClick: (path: string, options?: { isMeta?: boolean }) => void;
    onContextMenu: (e: React.MouseEvent, conn: ConnectionProfile) => void;
    isPathActive: (path: string) => boolean;
    getPathLabel: (path: string) => string | null;
}

export const NetworkConnectionsSection: React.FC<NetworkConnectionsSectionProps> = ({
    connections,
    expandedPaths,
    onExpand,
    onClick,
    onContextMenu,
    isPathActive,
    getPathLabel
}) => {
    return (
        <>
            <div className={styles.subsectionLabel}>Network</div>
            {connections.map((conn) => {
                const path = `ftp://${conn.id}/`;
                return (
                    <DiskItem
                        key={conn.id}
                        path={path}
                        label={`FTP: ${conn.label}`}
                        Icon={DatabaseIcon}
                        iconStyle={{ color: "#EC4899" }}
                        isActive={isPathActive(path)}
                        isExpanded={!!expandedPaths[path]}
                        onExpand={onExpand}
                        onClick={onClick}
                        selectionLabel={getPathLabel(path)}
                        onContextMenu={(e: React.MouseEvent) => onContextMenu(e, conn)}
                    />
                );
            })}
        </>
    );
};
