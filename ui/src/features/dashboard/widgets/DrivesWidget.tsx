import React, { useState } from "react";
import styles from "../dashboard.module.css";
import { getErrorMessage } from "../../../utils/errorUtils";
import { useAppStore } from "../../../store/useAppStore";
import { getOtherPanelId } from "../../../store/types";
import { setPanelPath, ConnectionProfile, handleRevealInExplorer, openTerminal } from "../../../ipc/commands";
import InfoIcon from "/assets/outlined-icons/new-icons/info.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";
import { formatBytes } from "../../../utils/formatters";
import SectionWrapper from "../components/SectionWrapper";
import sectionStyles from "../components/SectionWrapper.module.css";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddRemoteModal } from "../../../ui/modals/AddRemoteModal";
import { ConfirmModal } from "../../../ui/modals/ConfirmModal";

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

    const [remoteModalOpen, setRemoteModalOpen] = useState(false);
    const [confirmModalData, setConfirmModalData] = useState<{ open: boolean, id: string, name: string }>({ open: false, id: "", name: "" });

    const showContextMenu = useAppStore((state) => state.showContextMenu);

    const activePanelId = useAppStore((state) => state.activePanel);
    const activePanelState = useAppStore((state) => state.panels[activePanelId]) || { sortKey: 'name', sortDir: 'asc' };

    const handleDriveClick = async (e: React.MouseEvent, mountPoint: string) => {
        try {
            const state = useAppStore.getState();
            let targetPanelId = state.layout[0];
            
            if (e.ctrlKey) {
                if (state.layout.length >= 2) {
                    targetPanelId = state.layout[1];
                } else {
                    state.splitPanel(targetPanelId);
                    targetPanelId = useAppStore.getState().layout[1];
                }
            }
            // Need fresh panel obj in case we just created it
            const panel = useAppStore.getState().panels[targetPanelId];
            await setPanelPath(targetPanelId, mountPoint, panel?.sortKey || "type", panel?.sortDir || "asc");
        } catch (err: unknown) {
            console.error("Error opening drive from Dashboard:", err);
            useAppStore.getState().addToast(`Failed to open drive: ${getErrorMessage(err)}`, "error");
        }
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
        e.preventDefault();
        e.stopPropagation();

        const mountPoint = d.mount_point;
        const state = useAppStore.getState();
        const activePanelId = state.activePanel;
        const panels = state.panels;
        const addTab = state.addTab;

        const items = [
            {
                type: "custom_action",
                id: "open",
                label: "Open",
                onClick: () => handleDriveClick({ ctrlKey: false } as any, mountPoint)
            },
            {
                type: "custom_action",
                id: "openInNewTab",
                label: "Open in New Tab",
                onClick: () => {
                    addTab(activePanelId, mountPoint);
                    const p = panels[activePanelId];
                    setPanelPath(activePanelId, mountPoint, p?.sortKey || "name", p?.sortDir || "asc");
                }
            },
            {
                type: "custom_action",
                id: "openInOtherPanel",
                label: "Open in Other Panel",
                onClick: () => {
                    const state = useAppStore.getState();
                    let otherPanelId = getOtherPanelId(state, activePanelId);
                    
                    if (otherPanelId === activePanelId && state.layout.length < 2) {
                        state.splitPanel(activePanelId);
                        otherPanelId = useAppStore.getState().layout[1];
                    }
                    
                    state.addTab(otherPanelId, mountPoint);
                    const p = useAppStore.getState().panels[otherPanelId];
                    setPanelPath(otherPanelId, mountPoint, p?.sortKey || "name", p?.sortDir || "asc");
                }
            },
            { type: "separator", id: "sep1" }
        ];

        if (!d.isNet) {
            items.push(
                {
                    type: "custom_action",
                    id: "revealInExplorer",
                    label: "Reveal in Explorer",
                    onClick: () => handleRevealInExplorer(mountPoint)
                } as any,
                {
                    type: "custom_action",
                    id: "openTerminal",
                    label: "Open in Terminal",
                    onClick: () => openTerminal(mountPoint)
                } as any,
                {
                    type: "custom_action",
                    id: "copyPath",
                    label: "Copy path",
                    onClick: () => {
                        navigator.clipboard.writeText(mountPoint);
                        useAppStore.getState().addToast("Path copied to clipboard", "success");
                    }
                } as any
            );
        } else {
            items.push(
                {
                    type: "custom_action",
                    id: "copyAddress",
                    label: "Copy address",
                    onClick: () => {
                        navigator.clipboard.writeText(mountPoint);
                        useAppStore.getState().addToast("Address copied to clipboard", "success");
                    }
                } as any
            );
        }

        items.push({ type: "separator", id: "sep2" } as any);

        if (!d.isNet) {
            items.push({
                type: "custom_action",
                id: "properties",
                label: "Properties",
                onClick: () => useAppStore.getState().setDetailsModal(d as any)
            } as any);
        } else {
            items.push({
                type: "custom_action",
                id: "removeConnection",
                label: "Remove Connection",
                icon: <TrashIcon className="strokeIcon" />,
                onClick: () => {
                    setConfirmModalData({
                        open: true,
                        id: d.connection?.id || "",
                        name: d.short_label
                    });
                }
            } as any);
        }

        showContextMenu(e.clientX, e.clientY, items as any, { panelId: activePanelId, target: null, selection: [] });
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
                                    onDetailsClick={() => useAppStore.getState().setDetailsModal(d)}
                                    onContextMenu={(e) => handleContextMenu(e, d)}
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
                                    onDetailsClick={() => useAppStore.getState().setDetailsModal(d)}
                                    onContextMenu={(e) => handleContextMenu(e, d)}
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
                            onDetailsClick={() => {
                                // For FTP, we can't use scanDriveCategories directly as it's for local disks
                                // but we can still open the modal and it will try to scan as a folder
                                useAppStore.getState().setDetailsModal({
                                    path: d.mount_point,
                                    is_dir: true,
                                    name: d.short_label,
                                    name_no_ext: d.short_label,
                                    ext: "",
                                    size: 0,
                                    formatted_size: "---",
                                    modified: 0,
                                    restricted: false,
                                    is_system: false,
                                    has_subdirs: true,
                                    permissions: "",
                                    owner: "",
                                    created: 0,
                                    formatted_date: "",
                                    formatted_created: ""
                                });
                            }}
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
