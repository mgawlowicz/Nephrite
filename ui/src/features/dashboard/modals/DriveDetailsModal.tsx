import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "./DriveDetailsModal.module.css";
import { formatBytes } from "../../../utils/formatters";
import { scanDriveCategories, setPanelPath } from "../../../ipc/commands";
import type { StorageCategoryResult, StorageScanResultWrapper, TopFileEntry } from "../../../ipc/types";
import { useAppStore } from "../../../store/useAppStore";
import { getOtherPanelId } from "../../../store/types";

export type StorageCategoryId = "images" | "video" | "audio" | "documents" | "archives" | "apps" | "code" | "system" | "others" | "free";

export interface StorageCategory {
    id: StorageCategoryId;
    label: string;
    size: number; // bytes
    color: string;
}

export interface DriveModalData {
    available_space: number;
    total_space: number;
    mount_point: string;
    short_label: string;
    removable: boolean;
    file_system: string;
    is_read_only: boolean;
    categories?: StorageCategory[];
}

/** Default category palette — used when backend doesn't supply colors */
const CATEGORY_DEFAULTS: Record<StorageCategoryId, { label: string; color: string }> = {
    images: { label: "Images", color: "#E06C9F" },
    video: { label: "Video", color: "#D46CE0" },
    audio: { label: "Audio", color: "#6C8BE0" },
    documents: { label: "Documents", color: "#6CCFE0" },
    archives: { label: "Archives", color: "#E0C86C" },
    apps: { label: "Apps", color: "#E08A6C" },
    code: { label: "Code", color: "#A3D957" },
    system: { label: "System", color: "#7B8794" },
    others: { label: "Others", color: "#4A4A4A" },
    free: { label: "Free", color: "#282828" },
};

/** Global frontend cache so consecutive modal opens show the chart instantly */
const FRONTEND_CACHE: Record<string, StorageScanResultWrapper> = {};

export function DriveDetailsModal({ drive, onClose }: { drive: DriveModalData; onClose: () => void }) {
    // Attempt to load from frontend instantaneous cache
    const cached = useMemo(() => FRONTEND_CACHE[drive.mount_point], [drive.mount_point]);

    const [categories, setCategories] = useState<StorageCategory[]>(() => {
        if (!cached) return [];
        return cached.categories.map((r: StorageCategoryResult) => ({
            id: r.id as StorageCategoryId,
            label: r.label,
            size: r.size,
            color: r.color,
        }));
    });

    const [lastScanned, setLastScanned] = useState<number | null>(cached ? cached.last_scanned : null);
    const [topFiles, setTopFiles] = useState<TopFileEntry[]>(cached ? cached.top_files : []);
    const [activeTab, setActiveTab] = useState<"overview" | "largest_files">("overview");

    const activePanelId = useAppStore((s) => s.activePanel);
    const activePanelState = useAppStore((s) => s.panels[activePanelId]) || { sortKey: "name", sortDir: "asc" };

    const handleFileClick = async (e: React.MouseEvent, file: TopFileEntry) => {
        const lastSep = Math.max(file.path.lastIndexOf("/"), file.path.lastIndexOf("\\"));
        if (lastSep <= 0) return;
        const parentDir = file.path.substring(0, lastSep);

        let panelId = activePanelId;
        if (e.ctrlKey || e.metaKey) {
            panelId = getOtherPanelId(useAppStore.getState(), activePanelId);
        }

        const targetPanel = useAppStore.getState().panels[panelId];
        const sortKey = targetPanel?.sortKey || "name";
        const sortDir = targetPanel?.sortDir || "asc";
        onClose();
        try {
            await setPanelPath(panelId, parentDir, sortKey, sortDir);
            // Small delay to let the panel load before selecting
            setTimeout(() => {
                useAppStore.getState().selectSingle(panelId, file.path);
            }, 200);
        } catch (err: unknown) {
            console.error("Failed to navigate to file location:", err);
        }
    };

    // Only show the big shimmer if we have no data at all
    const [scanning, setScanning] = useState(!cached);
    const [isRefreshing, setIsRefreshing] = useState(false);

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    const performScan = useCallback((forceRefresh: boolean = false) => {
        let cancelled = false;

        // Only trigger the big overlay if we literally have no categories to show
        if (categories.length === 0) setScanning(true);
        setIsRefreshing(true);

        scanDriveCategories(drive.mount_point, forceRefresh)
            .then((res: StorageScanResultWrapper) => {
                if (cancelled) return;

                // Update frontend cache
                FRONTEND_CACHE[drive.mount_point] = res;

                const mapped: StorageCategory[] = res.categories.map((r: StorageCategoryResult) => ({
                    id: r.id as StorageCategoryId,
                    label: r.label,
                    size: r.size,
                    color: r.color,
                }));
                setCategories(mapped);
                setLastScanned(res.last_scanned);
                setTopFiles(res.top_files);
            })
            .catch((err: unknown) => {
                console.error("Failed to scan drive categories:", err);
                if (!cancelled && categories.length === 0) {
                    setCategories([]);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setScanning(false);
                    setIsRefreshing(false);
                }
            });

        return () => { cancelled = true; };
    }, [drive.mount_point, categories.length]);

    // Fetch real category data from backend on mount (uses cache if available)
    useEffect(() => {
        const cancel = performScan(false);
        return cancel;
    }, [performScan]);

    const usedSpace = drive.total_space - drive.available_space;
    const percentUsed = drive.total_space > 0 ? (usedSpace / drive.total_space) * 100 : 0;


    // Segments for the stacked bar (categories + free space)
    const segments = useMemo(() => {
        let cats;
        if (categories.length === 0) {
            // Generate dummy segments for the legend while scanning. 
            // We filter out "free" because we add the real free space segment below.
            cats = Object.entries(CATEGORY_DEFAULTS)
                .filter(([key]) => key !== "free")
                .map(([key, val]) => ({
                    id: key as StorageCategoryId,
                    label: val.label,
                    size: 0,
                    color: val.color,
                    percent: 0,
                }));
        } else {
            cats = categories.map((c) => {
                const p = drive.total_space > 0 ? (c.size / drive.total_space) * 100 : 0;
                return {
                    id: c.id,
                    label: c.label,
                    size: c.size,
                    color: c.color,
                    percent: Number(p.toFixed(3)),
                };
            });
        }

        const freeP = drive.total_space > 0 ? (drive.available_space / drive.total_space) * 100 : 0;
        cats.push({
            id: "free",
            label: "Free",
            size: drive.available_space,
            color: "#282828",
            percent: Number(freeP.toFixed(3)),
        });

        return cats;
    }, [categories, drive.total_space, drive.available_space]);

    let usedColor = "#A3D957";
    if (percentUsed > 90) usedColor = "#f85149";
    else if (percentUsed > 75) usedColor = "#d29922";

    const iconSrc = drive.removable
        ? "/assets/outlined-icons/new-icons/usb-fill.svg"
        : "/assets/outlined-icons/new-icons/hard-drive-fill.svg";

    const label = drive.removable ? `USB (${drive.short_label})` : `Disk (${drive.short_label})`;

    return (
        <div className={styles.driveOverlay} onClick={onClose}>
            <div className={styles.driveModal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.driveModalHeader}>
                    <div className={styles.driveModalIconBox}>
                        <img src={iconSrc} className={styles.icon} alt="disk" />
                    </div>
                    <div className={styles.driveModalTitleWrap}>
                        <div className={styles.driveModalTitle}>{label}</div>
                        <div className={styles.driveModalSub}>{drive.mount_point}</div>
                    </div>
                    <button className={styles.driveModalClose} onClick={onClose} title="Close (Esc)">
                        ✕
                    </button>
                </div>

                {/* ── Tabs ── */}
                <div className={styles.driveModalTabs}>
                    <button
                        className={`${styles.driveModalTab} ${activeTab === "overview" ? styles.active : ""}`}
                        onClick={() => setActiveTab("overview")}
                    >
                        Overview
                    </button>
                    <button
                        className={`${styles.driveModalTab} ${activeTab === "largest_files" ? styles.active : ""}`}
                        onClick={() => setActiveTab("largest_files")}
                    >
                        Largest Files
                    </button>
                </div>

                <div className={styles.driveModalBody}>
                    {activeTab === "overview" && (
                        <>
                            {/* ── Storage usage summary ── */}
                            <div className={styles.storageSectionHeader}>
                                <p className={styles.driveSectionLabel}>Storage</p>
                                <div className={styles.storageActionHeader}>
                                    {isRefreshing ? (
                                        <span className={styles.storageScanningStatus}>
                                            {categories.length > 0 ? "Updating…" : "Scanning…"}
                                        </span>
                                    ) : lastScanned ? (
                                        <span className={styles.storageLastScanned}>
                                            Scanned: {new Date(lastScanned).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    ) : null}
                                    <button
                                        className={`${styles.storageRefreshBtn} ${isRefreshing ? styles.refreshing : ""}`}
                                        onClick={() => performScan(true)}
                                        disabled={isRefreshing}
                                        title="Force rescan drive"
                                    >
                                        <img src="/assets/outlined-icons/new-icons/arrows-clockwise.svg" alt="Refresh" />
                                    </button>
                                </div>
                            </div>

                            <div className={styles.storageUsageSummary}>
                                <span className={styles.storageUsageValue} style={{ color: usedColor }}>
                                    {formatBytes(usedSpace)}
                                </span>
                                <span className={styles.storageUsageSep}>of</span>
                                <span className={styles.storageUsageTotal}>{formatBytes(drive.total_space)}</span>
                                <span className={styles.storageUsagePercent}>({percentUsed.toFixed(1)}%)</span>
                            </div>

                            {/* ── Stacked horizontal bar + legend ── */}
                            {isRefreshing && categories.length === 0 ? (
                                <div className={styles.storageScanningState}>
                                    <div className={styles.storageScanningBar} />
                                </div>
                            ) : categories.length > 0 ? (
                                <div className={styles.storageBarTrack}>
                                    {segments.filter(s => s.size > 0).map((seg) => (
                                        <div
                                            key={seg.id}
                                            className={styles.storageBarSegment}
                                            style={{
                                                width: `${Math.max(seg.percent, 0.4)}%`,
                                                backgroundColor: seg.color,
                                            }}
                                            title={`${seg.label}: ${formatBytes(seg.size)} (${seg.percent.toFixed(1)}%)`}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className={styles.storageScanningState}>
                                    <div className={styles.storageScanningLabel} style={{ padding: 0 }}>
                                        Could not scan drive categories.
                                    </div>
                                </div>
                            )}

                            {/* Always render the Legend Grid */}
                            <div className={styles.storageLegendGrid}>
                                {segments.map((seg) => (
                                    <div key={seg.id} className={styles.storageLegendItem}>
                                        <div
                                            className={styles.storageLegendDot}
                                            style={{ backgroundColor: seg.color }}
                                        />
                                        <span className={styles.storageLegendLabel}>{seg.label}</span>
                                        <span className={styles.storageLegendSize}>
                                            {scanning && categories.length === 0 ? "..." : formatBytes(seg.size)}
                                        </span>
                                    </div>
                                ))}
                            </div>

                            {/* ── Details rows ── */}
                            <p className={styles.driveSectionLabel}>Details</p>
                            <div className={styles.driveRow}>
                                <span className={styles.driveRowLabel}>Mount point</span>
                                <span className={`${styles.driveRowValue} ${styles.mono}`}>{drive.mount_point}</span>
                            </div>
                            <div className={styles.driveRow}>
                                <span className={styles.driveRowLabel}>File system</span>
                                <span className={styles.driveRowValue}>{drive.file_system}</span>
                            </div>
                            <div className={styles.driveRow}>
                                <span className={styles.driveRowLabel}>Type</span>
                                <span className={styles.driveRowValue}>
                                    <span className={`${styles.driveBadge} ${drive.removable ? styles.removable : styles.fixed}`}>
                                        {drive.removable ? "Removable" : "Fixed"}
                                    </span>
                                    {drive.is_read_only && (
                                        <span className={`${styles.driveBadge} ${styles.readOnly}`}>
                                            Read-only
                                        </span>
                                    )}
                                </span>
                            </div>
                        </>
                    )}

                    {activeTab === "largest_files" && (
                        <>
                            <div className={styles.storageSectionHeader}>
                                <p className={styles.driveSectionLabel}>Largest Files</p>
                                <div className={styles.storageActionHeader}>
                                    {isRefreshing ? (
                                        <span className={styles.storageScanningStatus}>
                                            {topFiles.length > 0 ? "Updating…" : "Scanning…"}
                                        </span>
                                    ) : lastScanned ? (
                                        <span className={styles.storageLastScanned}>
                                            Scanned: {new Date(lastScanned).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    ) : null}
                                    <button
                                        className={`${styles.storageRefreshBtn} ${isRefreshing ? styles.refreshing : ""}`}
                                        onClick={() => performScan(true)}
                                        disabled={isRefreshing}
                                        title="Force rescan drive"
                                    >
                                        <img src="/assets/outlined-icons/new-icons/arrows-clockwise.svg" alt="Refresh" />
                                    </button>
                                </div>
                            </div>

                            {isRefreshing && topFiles.length === 0 ? (
                                <div className={styles.storageScanningState} style={{ marginTop: '12px' }}>
                                    <div className={styles.storageScanningBar} />
                                </div>
                            ) : topFiles.length > 0 ? (
                                <>
                                    <div className={styles.largestFilesList}>
                                        {topFiles.map((file, idx) => (
                                            <div
                                                key={idx}
                                                className={styles.largestFileItem}
                                                onClick={(e) => handleFileClick(e, file)}
                                                title={`Click to open in left panel\nCtrl+Click to open in right panel`}
                                            >
                                                <div className={styles.largestFileInfo}>
                                                    <span className={styles.largestFileName} title={file.path}>
                                                        {file.name}
                                                    </span>
                                                    <span className={styles.largestFilePath}>{file.path}</span>
                                                </div>
                                                <span className={styles.largestFileSize}>{formatBytes(file.size)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            ) : (
                                <div className={styles.storageScanningLabel}>
                                    No significant large files found.
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className={styles.driveModalFooter}>
                    <button className={styles.driveFooterBtn} onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}
