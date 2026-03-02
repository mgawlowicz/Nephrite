import React, { useCallback, useEffect, useMemo, useState } from "react";
import styles from "../dashboard.module.css";
import { formatBytes } from "../../../../utils/formatters";
import { scanDriveCategories, StorageCategoryResult, StorageScanResultWrapper } from "../../../../ipc/commands";

export type StorageCategoryId = "images" | "video" | "audio" | "documents" | "archives" | "apps" | "code" | "system" | "others";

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
};

export function DriveDetailsModal({ drive, onClose }: { drive: DriveModalData; onClose: () => void }) {
    const [categories, setCategories] = useState<StorageCategory[]>([]);
    const [lastScanned, setLastScanned] = useState<number | null>(null);
    const [scanning, setScanning] = useState(true);

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    const performScan = useCallback((forceRefresh: boolean = false) => {
        let cancelled = false;
        setScanning(true);

        scanDriveCategories(drive.mount_point, forceRefresh)
            .then((res: StorageScanResultWrapper) => {
                if (cancelled) return;
                const mapped: StorageCategory[] = res.categories.map((r) => ({
                    id: r.id as StorageCategoryId,
                    label: r.label,
                    size: r.size,
                    color: r.color,
                }));
                setCategories(mapped);
                setLastScanned(res.last_scanned);
            })
            .catch((err) => {
                console.error("Failed to scan drive categories:", err);
                if (!cancelled) setCategories([]);
            })
            .finally(() => {
                if (!cancelled) setScanning(false);
            });

        return () => { cancelled = true; };
    }, [drive.mount_point]);

    // Fetch real category data from backend on mount (uses cache if available)
    useEffect(() => {
        const cancel = performScan(false);
        return cancel;
    }, [performScan]);

    const usedSpace = drive.total_space - drive.available_space;
    const percentUsed = drive.total_space > 0 ? (usedSpace / drive.total_space) * 100 : 0;


    // Segments for the stacked bar (categories + free space)
    const segments = useMemo(() => {
        const cats = categories.map((c) => ({
            id: c.id,
            label: c.label,
            size: c.size,
            color: c.color,
            percent: drive.total_space > 0 ? (c.size / drive.total_space) * 100 : 0,
        }));
        cats.push({
            id: "free" as any,
            label: "Free",
            size: drive.available_space,
            color: "#282828",
            percent: drive.total_space > 0 ? (drive.available_space / drive.total_space) * 100 : 0,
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

                <div className={styles.driveModalBody}>
                    {/* ── Storage usage summary ── */}
                    <div className={styles.storageSectionHeader}>
                        <p className={styles.driveSectionLabel}>Storage</p>
                        <div className={styles.storageActionHeader}>
                            {lastScanned && !scanning && (
                                <span className={styles.storageLastScanned}>
                                    Scanned: {new Date(lastScanned).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                            )}
                            <button
                                className={styles.storageRefreshBtn}
                                onClick={() => performScan(true)}
                                disabled={scanning}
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
                    {scanning ? (
                        <div className={styles.storageScanningState}>
                            <div className={styles.storageScanningBar} />
                            <span className={styles.storageScanningLabel}>Scanning drive…</span>
                        </div>
                    ) : categories.length > 0 ? (
                        <>
                            <div className={styles.storageBarTrack}>
                                {segments.map((seg) => (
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

                            <div className={styles.storageLegendGrid}>
                                {segments.map((seg) => (
                                    <div key={seg.id} className={styles.storageLegendItem}>
                                        <div
                                            className={styles.storageLegendDot}
                                            style={{ backgroundColor: seg.color }}
                                        />
                                        <span className={styles.storageLegendLabel}>{seg.label}</span>
                                        <span className={styles.storageLegendSize}>{formatBytes(seg.size)}</span>
                                    </div>
                                ))}
                            </div>
                        </>
                    ) : (
                        <div className={styles.storageScanningLabel}>
                            Could not scan drive categories.
                        </div>
                    )}

                    {/* ── Details rows ── */}
                    <p className={styles.driveSectionLabel}>Details</p>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Mount point</span>
                        <span className={`${styles.driveRowValue} ${styles.mono}`}>{drive.mount_point}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Type</span>
                        <span className={styles.driveRowValue}>
                            <span className={`${styles.driveBadge} ${drive.removable ? styles.removable : styles.fixed}`}>
                                {drive.removable ? "Removable" : "Fixed"}
                            </span>
                        </span>
                    </div>
                </div>

                <div className={styles.driveModalFooter}>
                    <button className={styles.driveFooterBtn} onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}
