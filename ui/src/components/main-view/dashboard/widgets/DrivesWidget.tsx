import React, { useState } from "react";
import styles from "../dashboard.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath, ConnectionProfile } from "../../../../ipc/commands";
import { formatBytes } from "../../../../utils/formatters";
import SectionWrapper from "../components/SectionWrapper";
import sectionStyles from "../components/SectionWrapper.module.css";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddRemoteModal } from "../../../sidebar/sections/local/AddRemoteModal";
import { useContextMenu } from "../../../../hooks/useContextMenu";
import { GenericContextMenu, ContextMenuConfig } from "../../../common/ContextMenu/GenericContextMenu";
import { ConfirmModal } from "../../../common/ConfirmModal/ConfirmModal";

interface DriveItem {
    available_space: number;
    total_space: number;
    mount_point: string;
    short_label: string;
    isNet: boolean;
    removable: boolean;
    file_system: string;
    is_read_only: boolean;
    connection?: ConnectionProfile;
}

const FTP_ICON_FILTER = "invert(63%) sepia(87%) saturate(2227%) hue-rotate(301deg) brightness(97%) contrast(92%)";

interface WrapperProps {
    id: string;
    isDragOverlay?: boolean;
}

export default function DrivesWidget(props: WrapperProps) {
    const disks = useAppStore((state) => state.disks);
    const connections = useAppStore((state) => state.connections);
    const setDashboardModal = useAppStore((state) => state.setDashboardModal);
    const removeConnection = useAppStore((state) => state.removeConnection);

    const [remoteModalOpen, setRemoteModalOpen] = useState(false);
    const [confirmModalData, setConfirmModalData] = useState<{ open: boolean, id: string, name: string }>({ open: false, id: "", name: "" });

    const { contextMenu, handleContextMenu, closeContextMenu } = useContextMenu<DriveItem>();

    const leftSortKey = useAppStore((state) => state.leftPanel.sortKey);
    const leftSortDir = useAppStore((state) => state.leftPanel.sortDir);
    const rightSortKey = useAppStore((state) => state.rightPanel.sortKey);
    const rightSortDir = useAppStore((state) => state.rightPanel.sortDir);
    const activePanel = useAppStore((state) => state.activePanel);

    const handleDriveClick = async (e: React.MouseEvent, mountPoint: string) => {
        try {
            const panelId = e.ctrlKey ? (activePanel === "left" ? "right" : "left") : activePanel;
            if (panelId === "right") {
                await setPanelPath("right", mountPoint, rightSortKey, rightSortDir);
            } else {
                await setPanelPath("left", mountPoint, leftSortKey, leftSortDir);
            }
        } catch (err) {
            console.error("Error opening drive from Dashboard:", err);
        }
    };

    const items: DriveItem[] = [
        ...disks.map((d) => ({ ...d, isNet: false })),
        ...connections.map((c) => ({
            available_space: 0,
            total_space: 0,
            mount_point: `ftp://${c.id}/`,
            short_label: c.label || c.host,
            isNet: true,
            removable: false,
            file_system: "FTP",
            is_read_only: false,
            connection: c
        }))
    ];

    const fixedDisks = items.filter(d => !d.isNet && !d.removable);
    const removableDisks = items.filter(d => !d.isNet && d.removable);
    const ftpConnections = items.filter(d => d.isNet);

    const getDriveProps = (d: DriveItem) => {
        const usedSpace = d.total_space - d.available_space;
        const percentUsed = d.total_space > 0 ? (usedSpace / d.total_space) * 100 : 0;

        if (d.isNet) {
            return {
                title: `FTP: ${d.short_label}`,
                subtitle: "Connected",
                subtitle2: `${d.connection?.host || '—'}:${d.connection?.port || '—'}`,
                icon: "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg",
                iconFilter: FTP_ICON_FILTER,
                status: "connected" as const,
                tooltip: d.mount_point,
            };
        }

        return {
            title: d.removable ? `USB (${d.short_label})` : `Disk (${d.short_label})`,
            subtitle: `${formatBytes(d.available_space)} free of ${formatBytes(d.total_space)}`,
            icon: d.removable
                ? "/assets/outlined-icons/new-icons/usb-fill.svg"
                : "/assets/outlined-icons/new-icons/hard-drive-fill.svg",
            progress: percentUsed,
            tooltip: `${formatBytes(d.available_space)} free of ${formatBytes(d.total_space)}`,
        };
    };

    return (
        <>
            <SectionWrapper color="#ff7445" title="Local" {...props}>
                {fixedDisks.length > 0 && (
                    <>
                        <p className={sectionStyles.subsectionLabel}>Fixed</p>
                        <div className={styles.cardsGrid}>
                            {fixedDisks.map((d) => (
                                <DashboardCard
                                    key={d.mount_point}
                                    {...getDriveProps(d)}
                                    onClick={(e) => handleDriveClick(e, d.mount_point)}
                                    onDetailsClick={() => setDashboardModal("drive", d)}
                                />
                            ))}
                        </div>
                    </>
                )}
                {removableDisks.length > 0 && (
                    <>
                        <p className={sectionStyles.subsectionLabel}>Removable</p>
                        <div className={styles.cardsGrid}>
                            {removableDisks.map((d) => (
                                <DashboardCard
                                    key={d.mount_point}
                                    {...getDriveProps(d)}
                                    onClick={(e) => handleDriveClick(e, d.mount_point)}
                                    onDetailsClick={() => setDashboardModal("drive", d)}
                                />
                            ))}
                        </div>
                    </>
                )}
                <p className={sectionStyles.subsectionLabel}>Network</p>
                <div className={styles.cardsGrid}>
                    {ftpConnections.map((d) => (
                        <DashboardCard
                            key={d.mount_point}
                            {...getDriveProps(d)}
                            onClick={(e) => handleDriveClick(e, d.mount_point)}
                            onDetailsClick={() => setDashboardModal("ftp", d)}
                            onContextMenu={(e) => handleContextMenu(e, d)}
                        />
                    ))}

                    <DashboardCard
                        title="SMB / CIFS"
                        subtitle="Coming soon"
                        icon="/assets/outlined-icons/new-icons/collections-icons/hard-drive-fill.svg"
                        status="coming-soon"
                    />
                    <DashboardCard
                        title="SFTP / SSH"
                        subtitle="Coming soon"
                        icon="/assets/outlined-icons/new-icons/collections-icons/terminal-fill.svg"
                        status="coming-soon"
                    />

                    <div className={cardStyles.addCard} onClick={() => setRemoteModalOpen(true)}>
                        <img
                            src="/assets/outlined-icons/new-icons/plus.svg"
                            className={cardStyles.autoInvert}
                            alt="Add"
                        />
                        <span>Add remote disk</span>
                    </div>
                </div>
            </SectionWrapper>

            <AddRemoteModal
                open={remoteModalOpen}
                onClose={() => setRemoteModalOpen(false)}
            />

            {contextMenu && (
                <GenericContextMenu
                    x={contextMenu.x}
                    y={contextMenu.y}
                    onClose={closeContextMenu}
                    config={{
                        groups: [
                            [
                                {
                                    label: "Remove Connection",
                                    icon: "/assets/outlined-icons/new-icons/cube.svg",
                                    onClick: () => {
                                        setConfirmModalData({
                                            open: true,
                                            id: contextMenu.item.connection?.id || "",
                                            name: contextMenu.item.short_label
                                        });
                                        closeContextMenu();
                                    }
                                }
                            ]
                        ]
                    }}
                />
            )}

            <ConfirmModal
                open={confirmModalData.open}
                title="Remove Connection"
                message={`Are you sure you want to remove the connection "${confirmModalData.name}"? This action cannot be undone.`}
                confirmText="Remove"
                cancelText="Cancel"
                onConfirm={() => {
                    removeConnection(confirmModalData.id);
                    setConfirmModalData({ open: false, id: "", name: "" });
                }}
                onCancel={() => setConfirmModalData({ open: false, id: "", name: "" })}
            />
        </>
    );
}
