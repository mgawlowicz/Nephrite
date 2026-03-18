import React, { useState } from "react";
import styles from "../dashboard.module.css";
import { useAppStore } from "../../../store/useAppStore";
import { ConnectionProfile } from "../../../ipc/commands";
import { DiskInfo } from "../../../ipc/types";
import { formatBytes } from "../../../utils/formatters";
import { SectionWrapper } from "../components/SectionWrapper";
import sectionStyles from "../components/SectionWrapper.module.css";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddRemoteModal, ConfirmModal } from "../../../ui";
import { useSidebarContextMenu } from "../../sidebar/hooks/useSidebarContextMenu";
import { NavigationOptions } from "../../../store/types";

interface DriveItem {
    name: string;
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
    const removeConnection = useAppStore((state) => state.removeConnection);
    const activePanelId = useAppStore((state) => state.activePanel);

    const [remoteModalOpen, setRemoteModalOpen] = useState(false);
    const [confirmModalData, setConfirmModalData] = useState<{ open: boolean, id: string, name: string }>({ open: false, id: "", name: "" });

    const { handleNavigate, showDiskMenu, showConnectionMenu } = useSidebarContextMenu(activePanelId);

    const handleDriveClick = async (mountPoint: string, options?: NavigationOptions) => {
        await handleNavigate(mountPoint, options);
    };

    const items: DriveItem[] = [
        ...disks.map((d) => ({ ...d, isNet: false })),
        ...connections.map((c) => ({
            name: c.label || c.host,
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

    const handleContextMenu = (e: React.MouseEvent, d: DriveItem) => {
        if (!d.isNet) {
            showDiskMenu(e, {
                mount_point: d.mount_point,
                name: d.name,
                available_space: d.available_space,
                total_space: d.total_space,
                short_label: d.short_label,
                removable: d.removable,
                file_system: d.file_system,
                is_read_only: d.is_read_only
            });
        } else if (d.connection) {
            showConnectionMenu(e, d.connection, (id, name) => {
                setConfirmModalData({ open: true, id, name });
            });
        }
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
                                    onClick={(e) => handleDriveClick(d.mount_point, { isMeta: e.ctrlKey || e.metaKey })}
                                    onDetailsClick={() => {
                                        const diskInfo: DiskInfo = {
                                            name: d.name,
                                            mount_point: d.mount_point,
                                            short_label: d.short_label,
                                            total_space: d.total_space,
                                            available_space: d.available_space,
                                            removable: d.removable,
                                            file_system: d.file_system,
                                            is_read_only: d.is_read_only
                                        };
                                        useAppStore.getState().setDetailsModal(diskInfo);
                                    }}
                                    onContextMenu={(e) => { handleContextMenu(e, d); }}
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
                                    onClick={(e) => handleDriveClick(d.mount_point, { isMeta: e.ctrlKey || e.metaKey })}
                                    onDetailsClick={() => {
                                        const diskInfo: DiskInfo = {
                                            name: d.name,
                                            mount_point: d.mount_point,
                                            short_label: d.short_label,
                                            total_space: d.total_space,
                                            available_space: d.available_space,
                                            removable: d.removable,
                                            file_system: d.file_system,
                                            is_read_only: d.is_read_only
                                        };
                                        useAppStore.getState().setDetailsModal(diskInfo);
                                    }}
                                    onContextMenu={(e) => { handleContextMenu(e, d); }}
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
                            onClick={(e) => handleDriveClick(d.mount_point, { isMeta: e.ctrlKey || e.metaKey })}
                            onDetailsClick={() => {
                                useAppStore.getState().setDetailsModal({
                                    path: d.mount_point,
                                    is_dir: true,
                                    name: d.short_label,
                                    name_no_ext: d.short_label,
                                    ext: "",
                                    size: 0,
                                    formatted_size: "---",
                                    modified: 0,
                                    formatted_date: "---",
                                    created: 0,
                                    formatted_created: "---",
                                    restricted: false,
                                    is_system: false,
                                    has_subdirs: true,
                                    permissions: "",
                                    owner: ""
                                });
                            }}
                            onContextMenu={(e) => { handleContextMenu(e, d); }}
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

                    <div className={cardStyles.addCard} onClick={() => { setRemoteModalOpen(true); }}>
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
                onClose={() => { setRemoteModalOpen(false); }}
            />

            <ConfirmModal
                open={confirmModalData.open}
                title="Remove Connection"
                message={`Are you sure you want to remove the connection "${confirmModalData.name}"? This action cannot be undone.`}
                confirmText="Remove"
                cancelText="Cancel"
                onConfirm={() => {
                    void removeConnection(confirmModalData.id);
                    setConfirmModalData({ open: false, id: "", name: "" });
                }}
                onCancel={() => { setConfirmModalData({ open: false, id: "", name: "" }); }}
            />
        </>
    );
}
