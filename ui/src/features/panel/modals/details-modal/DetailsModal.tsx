import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
    handleRevealInExplorer,
    getExtendedMetadata,
    calculateFolderSize,
    calculateFileHash,
    scanDriveCategories,
    setPanelPath,
    cancelOperation,
} from "../../../../ipc/commands";
import { isCancellationError } from "../../../../ipc/safeInvoke";
import type { ExtendedMetadata, FolderSizeResult, StorageScanResultWrapper, TopFileEntry, DirectoryEntry, DiskInfo } from "../../../../ipc/types";
import styles from "./detailsModal.module.css";
import { formatBytes } from "../../../../utils/formatters";
import { getErrorMessage } from "../../../../utils/errorUtils";
import { useAppStore } from "../../../../store/useAppStore";
import { getOtherPanelId } from "../../../../store/types";

interface DetailsModalProps {
    entry: DirectoryEntry | DiskInfo;
    onClose: () => void;
}

export type StorageCategoryId = "images" | "video" | "audio" | "documents" | "archives" | "apps" | "code" | "system" | "others";

export interface StorageCategory {
    id: StorageCategoryId;
    label: string;
    size: number;
    color: string;
}

const CATEGORY_DEFAULTS: Record<StorageCategoryId, { label: string; color: string }> = {
    images: { label: "Media", color: "#f04a25" },
    video: { label: "Media", color: "#f04a25" },
    audio: { label: "Media", color: "#f04a25" },
    documents: { label: "Documents", color: "#724ccb" },
    archives: { label: "Archives", color: "#f7e340" },
    apps: { label: "Apps", color: "#aacf53" },
    code: { label: "Code", color: "#45b1ff" },
    system: { label: "System", color: "#7b8794" },
    others: { label: "Others", color: "#6d6d6d" },
};

function formatTimestamp(ts: number | null | undefined): string {
    if (!ts) return "—";
    return new Date(ts * 1000).toLocaleString();
}

function formatScanTime(epoch: number): string {
    return new Date(epoch).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

interface FolderCacheEntry {
    categories: StorageCategory[];
    totalSize: number;
    folderSize: FolderSizeResult;
    lastScanned: number;
    topFiles: TopFileEntry[];
}

const FRONTEND_CACHE: Record<string, FolderCacheEntry> = {};

type TabType = "overview" | "largest_files";

export const DetailsModal: React.FC<DetailsModalProps> = ({ entry, onClose }) => {
    const normalizedEntry = useMemo<DirectoryEntry>(() => {
        if ('mount_point' in entry) {
            return {
                path: entry.mount_point,
                is_dir: true,
                name: entry.short_label || entry.name,
                name_no_ext: entry.short_label || entry.name,
                ext: "",
                size: entry.total_space,
                formatted_size: formatBytes(entry.total_space),
                modified: 0,
                restricted: false,
                is_system: false,
                has_subdirs: true,
                permissions: "",
                owner: "",
                created: 0,
                formatted_date: "",
                formatted_created: ""
            };
        }
        return entry;
    }, [entry]);

    // Attempt to load from frontend instantaneous cache
    const cached = useMemo(() => FRONTEND_CACHE[normalizedEntry.path], [normalizedEntry.path]);

    // Close on Escape
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => { document.removeEventListener("keydown", handleKeyDown); };
    }, [handleKeyDown]);

    const [extMeta, setExtMeta] = useState<ExtendedMetadata | null>(null);
    const [activeTab, setActiveTab] = useState<TabType>("overview");

    const [folderSize, setFolderSize] = useState<FolderSizeResult | null>(cached ? cached.folderSize : null);
    const [folderSizeLoading, setFolderSizeLoading] = useState(false);

    const [md5Hash, setMd5Hash] = useState<string | null>(null);
    const [md5HashLoading, setMd5HashLoading] = useState(false);

    const [sha256Hash, setSha256Hash] = useState<string | null>(null);
    const [sha256HashLoading, setSha256HashLoading] = useState(false);
    const [categories, setCategories] = useState<StorageCategory[]>(cached ? cached.categories : []);
    const [isScanning, setIsScanning] = useState(false);
    const [lastScanned, setLastScanned] = useState<number | null>(cached ? cached.lastScanned : null);
    const [topFiles, setTopFiles] = useState<TopFileEntry[]>(cached ? cached.topFiles : []);
    const [isFirstLoad, setIsFirstLoad] = useState(!cached);

    const activePanelId = useAppStore((s) => s.activePanel);
    const disks = useAppStore((s) => s.disks);

    const driveInfoForDisplay = useMemo(() => {
        if ('mount_point' in entry) return entry;
        
        // Simple check for Windows drive roots (e.g. C:, C:\)
        if (/^[a-zA-Z]:\\?$/.exec(normalizedEntry.path)) {
            const driveLetter = normalizedEntry.path.charAt(0).toUpperCase();
            return disks.find(d => d.mount_point.toUpperCase().startsWith(driveLetter));
        }
        return null;
    }, [entry, normalizedEntry.path, disks]);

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
            setTimeout(() => {
                useAppStore.getState().selectSingle(panelId, file.path);
            }, 200);
        } catch (err: unknown) {
            console.error("Failed to navigate to file location:", err);
            useAppStore.getState().addToast(`Failed to navigate: ${getErrorMessage(err)}`, "error");
        }
    };

    const performScan = useCallback((forceRefresh = false, mountedRef?: { current: boolean }) => {
        if (!normalizedEntry.is_dir) return;


        setIsScanning(true);
        scanDriveCategories(normalizedEntry.path, forceRefresh)
            .then((res: StorageScanResultWrapper) => {
                if (mountedRef && !mountedRef.current) return;
                const mapped: StorageCategory[] = res.categories.map((r) => ({
                    id: r.id as StorageCategoryId,
                    label: r.label,
                    size: r.size,
                    color: r.color,
                }));
                setCategories(mapped);
                setLastScanned(res.last_scanned);
                setTopFiles(res.top_files);

                // Update folderSize with counts from the scan result
                const updatedFolderSize: FolderSizeResult = {
                    total_bytes: res.total_size,
                    file_count: res.file_count,
                    folder_count: res.folder_count
                };
                setFolderSize(updatedFolderSize);

                const cache = FRONTEND_CACHE[normalizedEntry.path] ??= {} as FolderCacheEntry;
                cache.categories = mapped;
                cache.totalSize = res.total_size;
                cache.folderSize = updatedFolderSize;
                cache.lastScanned = res.last_scanned;
                cache.topFiles = res.top_files;

                // Set first load to false shortly after data arrives to prevent re-animation on tab switch
                // Set first load to false shortly after data arrives to trigger/allow animation
                if (isFirstLoad || forceRefresh) {
                    setIsFirstLoad(true);
                    setTimeout(() => { setIsFirstLoad(false); }, 800);
                }
            })
            .catch((err: unknown) => {
                if (isCancellationError(err) || (mountedRef && !mountedRef.current)) return;
                console.error("Failed to scan folder categories:", err);
                useAppStore.getState().addToast(`Scan failed: ${getErrorMessage(err)}`, "error");
            })
            .finally(() => {
                if (mountedRef && !mountedRef.current) return;
                setIsScanning(false);
            });
    }, [normalizedEntry.path, normalizedEntry.is_dir]);

    useEffect(() => {
        const mountedRef = { current: true };
        getExtendedMetadata(normalizedEntry.path).then((meta) => {
            if (mountedRef.current) setExtMeta(meta);
        }).catch((err: unknown) => { console.error(err); });

        if (normalizedEntry.is_dir) {
            if (!cached) setFolderSizeLoading(true);
            calculateFolderSize(normalizedEntry.path)
                .then((res) => {
                    if (!mountedRef.current) return;
                    setFolderSize(res);
                    const cache = FRONTEND_CACHE[normalizedEntry.path] ??= {} as FolderCacheEntry;
                    cache.folderSize = res;
                })
                .catch((err: unknown) => {
                    if (isCancellationError(err) || !mountedRef.current) return;
                    console.error(err);
                })
                .finally(() => {
                    if (mountedRef.current) setFolderSizeLoading(false);
                });

            performScan(false, mountedRef);
        }

        return () => { 
            mountedRef.current = false; 
            // Cancel background operations if modal is closed during work
            cancelOperation(`folder_size:${normalizedEntry.path}`).catch(() => {});
            cancelOperation(`storage_scan:${normalizedEntry.path}`).catch(() => {});
            cancelOperation(`file_hash:${normalizedEntry.path}`).catch(() => {});
        };
    }, [normalizedEntry.path, normalizedEntry.is_dir, performScan, cached]);

    const handleCalculateHash = async (algo: "md5" | "sha256") => {
        if (algo === "md5") {
            setMd5HashLoading(true);
            setMd5Hash(null);
        } else {
            setSha256HashLoading(true);
            setSha256Hash(null);
        }

        try {
            const hash = await calculateFileHash(normalizedEntry.path, algo);
            if (algo === "md5") setMd5Hash(hash);
            else setSha256Hash(hash);
        } catch (e: unknown) {
            if (isCancellationError(e)) return;
            console.error(e);
            if (algo === "md5") setMd5Hash("Error calculating md5");
            else setSha256Hash("Error calculating sha256");
        } finally {
            if (algo === "md5") setMd5HashLoading(false);
            else setSha256HashLoading(false);
        }
    };

    const handleCancelOperation = async () => {
        const opId = `file_hash:${normalizedEntry.path}`;
        try {
            await cancelOperation(opId);
        } catch (e) {
            console.error("Failed to cancel operation:", e);
        }
    };

    const segments = useMemo(() => {
        if (!normalizedEntry.is_dir || categories.length === 0) return [];
        
        // Priority: Real Drive Usage > Scanned Folder Size
        let total = folderSize?.total_bytes || 0;
        if (driveInfoForDisplay) {
            total = driveInfoForDisplay.total_space;
        }

        // Group categories by label (Media = images + video + audio)
        const grouped: Record<string, { label: string; size: number; color: string; id: string }> = {};

        categories.forEach((c) => {
            const def = CATEGORY_DEFAULTS[c.id];
            const label = def?.label || c.label;
            const color = def?.color || c.color;

            if (!grouped[label]) {
                grouped[label] = { label, size: 0, color, id: c.id };
            }
            grouped[label].size += c.size;
        });

        const segs = Object.values(grouped).map((g) => ({
            id: g.id,
            label: g.label,
            size: g.size,
            color: g.color,
            percent: total > 0 ? (g.size / total) * 100 : 0,
        }));

        // If we have drive info, we can show "System/Other" overhead
        if (driveInfoForDisplay && total > 0) {
            const actualUsed = driveInfoForDisplay.total_space - driveInfoForDisplay.available_space;
            const accountedSize = segs.reduce((acc, s) => acc + s.size, 0);
            const unaccounted = actualUsed - accountedSize;
            if (unaccounted > 1024 * 1024 * 100) { // Only show if > 100MB
                segs.push({
                    id: "unaccounted",
                    label: "OS / Unavailable",
                    size: unaccounted,
                    color: "#3d3d3d", // Dark gray
                    percent: (unaccounted / total) * 100
                });
            }

            // Add Free Space segment for legend and hover
            segs.push({
                id: "free",
                label: "Free Space",
                size: driveInfoForDisplay.available_space,
                color: "transparent",
                percent: (driveInfoForDisplay.available_space / total) * 100
            });
        }

        return segs;
    }, [categories, folderSize, normalizedEntry.is_dir, driveInfoForDisplay]);

    const storageSummaryLabel = useMemo(() => {
        const used = folderSizeLoading ? "..." : formatBytes(
            driveInfoForDisplay 
                ? (driveInfoForDisplay.total_space - driveInfoForDisplay.available_space)
                : (folderSize?.total_bytes || 0)
        );
        if (driveInfoForDisplay) {
            return (
                <>
                    <span className={styles.storageUsageValue}>{used}</span>
                    <span className={styles.storageUsageTotal}>used from {formatBytes(driveInfoForDisplay.total_space)}</span>
                </>
            );
        }
        return (
            <>
                <span className={styles.storageUsageValue}>{used}</span>
                <span className={styles.storageUsageTotal}>Used on Disk</span>
            </>
        );
    }, [folderSize, folderSizeLoading, driveInfoForDisplay]);

    const ext = normalizedEntry.ext ? `.${normalizedEntry.ext}` : null;
    const fileName = normalizedEntry.is_dir ? normalizedEntry.name : normalizedEntry.name_no_ext;

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => { e.stopPropagation(); }}>

                {/* Header */}
                <div className={styles.header}>
                    <div className={styles.headerIcon}>
                        {normalizedEntry.is_dir ? (
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z" />
                            </svg>
                        ) : (
                            <svg viewBox="0 0 24 24" fill="currentColor">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" />
                                <polyline points="14 2 14 8 20 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                            </svg>
                        )}
                    </div>
                    <div className={styles.headerText}>
                        <div className={styles.headerName}>
                            {fileName}{ext && <span style={{ color: "#555" }}>{ext}</span>}
                        </div>
                    </div>
                    <button className={styles.closeBtn} onClick={onClose} title="Close (Esc)">✕</button>
                </div>

                {normalizedEntry.is_dir && (
                    <div className={styles.tabs}>
                        <button
                            className={`${styles.tab} ${activeTab === "overview" ? styles.active : ""}`}
                            onClick={() => { setActiveTab("overview"); }}
                        >
                            Overview
                        </button>
                        <button
                            className={`${styles.tab} ${activeTab === "largest_files" ? styles.active : ""}`}
                            onClick={() => { setActiveTab("largest_files"); }}
                        >
                            Largest Files
                        </button>
                    </div>
                )}

                {/* Body */}
                <div className={styles.body}>
                    {activeTab === "overview" && (
                        <>
                            {normalizedEntry.is_dir && (
                                <div className={`${styles.rowGroup} ${styles.rowGroupFull}`}>
                                    <div className={styles.storageSectionHeader}>
                                        <p className={styles.sectionLabel}>Storage</p>
                                        <div className={styles.storageActionHeader}>
                                            {isScanning ? (
                                                <span className={styles.storageScanningStatus}>
                                                    {categories.length > 0 ? "Updating…" : "Scanning…"}
                                                </span>
                                            ) : lastScanned ? (
                                                <span className={styles.storageLastScanned}>
                                                    Scanned: {formatScanTime(lastScanned)}
                                                </span>
                                            ) : null}
                                            <button
                                                className={`${styles.storageRefreshBtn} ${isScanning ? styles.refreshing : ""}`}
                                                onClick={() => { performScan(true); }}
                                                disabled={isScanning}
                                                title="Force rescan folder"
                                            >
                                                <img src="/assets/outlined-icons/new-icons/arrows-clockwise.svg" alt="Refresh" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className={styles.storageContent}>
                                        <div className={styles.storageUsageSummary}>
                                            {storageSummaryLabel}
                                        </div>

                                        <div
                                            key={lastScanned || "initial"}
                                            className={`${styles.storageBarTrack} ${segments.length > 0 ? styles.hasData : ""} ${!isFirstLoad ? styles.noAnim : ""}`}
                                        >
                                            {segments.filter(s => s.size > 0).map((seg) => (
                                                <div
                                                    key={seg.id}
                                                    className={styles.storageBarSegment}
                                                    style={{
                                                        width: `${Math.max(seg.percent, 0.8)}%`,
                                                        minWidth: '8px',
                                                        backgroundColor: seg.color,
                                                    }}
                                                    title={`${seg.label}: ${formatBytes(seg.size)} (${seg.percent.toFixed(1)}%)`}
                                                />
                                            ))}
                                        </div>

                                        <div className={styles.storageLegendInline}>
                                            {segments.filter(seg => seg.size > 0).map((seg, _i) => (
                                                <div
                                                    key={seg.id}
                                                    className={styles.storageLegendItem}
                                                    title={`${seg.label}: ${formatBytes(seg.size)} (${seg.percent.toFixed(1)}%)`}
                                                >
                                                    <div
                                                        className={`${styles.storageLegendDot} ${seg.id === 'free' ? styles.dashed : ""}`}
                                                        style={{ backgroundColor: seg.id === 'free' ? 'transparent' : seg.color }}
                                                    />
                                                    <span className={styles.storageLegendLabel}>{seg.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            <div className={styles.rowGroup}>
                                <p className={styles.sectionLabel}>General</p>
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Full Path</span>
                                    <span className={`${styles.rowValue} ${styles.mono}`}>{normalizedEntry.path}</span>
                                </div>
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Type</span>
                                    <span className={styles.rowValue}>
                                        <span className={`${styles.badge} ${normalizedEntry.is_dir ? styles.badgeFolder : styles.badgeFile}`}>
                                            {normalizedEntry.is_dir ? "Folder" : "File"}
                                        </span>
                                        {normalizedEntry.restricted && (
                                            <span className={`${styles.badge} ${styles.badgeRestricted}`} style={{ marginLeft: 6 }}>
                                                Restricted
                                            </span>
                                        )}
                                        {extMeta?.is_readonly && (
                                            <span className={`${styles.badge} ${styles.badgeReadOnly}`} style={{ marginLeft: 6 }}>
                                                Read-Only
                                            </span>
                                        )}
                                    </span>
                                </div>
                                {!normalizedEntry.is_dir && ext && (
                                    <div className={styles.row}>
                                        <span className={styles.rowLabel}>Extension</span>
                                        <span className={`${styles.rowValue} ${styles.mono}`}>{ext}</span>
                                    </div>
                                )}
                                {!normalizedEntry.is_dir && (
                                    <div className={styles.row}>
                                        <span className={styles.rowLabel}>Size</span>
                                        <span className={`${styles.rowValue} ${styles.accent}`}>
                                            {normalizedEntry.formatted_size || formatBytes(normalizedEntry.size)}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className={styles.rowGroup}>
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Created</span>
                                    <span className={styles.rowValue}>
                                        {extMeta ? formatTimestamp(extMeta.created) : "Loading..."}
                                    </span>
                                </div>
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Modified</span>
                                    <span className={styles.rowValue}>
                                        {formatTimestamp(normalizedEntry.modified)}
                                    </span>
                                </div>
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Accessed</span>
                                    <span className={styles.rowValue}>
                                        {extMeta ? formatTimestamp(extMeta.accessed) : "Loading..."}
                                    </span>
                                </div>
                            </div>

                            {normalizedEntry.is_dir && (
                                <div className={styles.rowGroup}>
                                    <div className={styles.row}>
                                        <span className={styles.rowLabel}>Items</span>
                                        <span className={styles.rowValue}>
                                            {folderSizeLoading ? (
                                                "—"
                                            ) : folderSize ? (
                                                <span className={styles.accent}>
                                                    {folderSize.file_count.toLocaleString()} Files, {folderSize.folder_count.toLocaleString()} Folders
                                                </span>
                                            ) : (
                                                "—"
                                            )}
                                        </span>
                                    </div>
                                </div>
                            )}

                            {!normalizedEntry.is_dir && (
                                <div className={styles.rowGroup}>
                                    <div className={`${styles.row} ${styles.rowAlignTop}`}>
                                        <span className={styles.rowLabel}>MD5</span>
                                        <div className={`${styles.rowValue} ${styles.hashValueContainer}`}>
                                            {md5HashLoading ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ fontStyle: "italic", color: "#666" }}>Calculating...</span>
                                                    <button 
                                                        className={styles.cancelBtnSmall} 
                                                        onClick={() => handleCancelOperation()}
                                                        title="Cancel calculation"
                                                    >
                                                        ✕
                                                    </button>
                                                </div>
                                            ) : md5Hash ? (
                                                <code className={styles.mono} style={{ fontSize: 11, wordBreak: "break-all" }}>
                                                    {md5Hash}
                                                </code>
                                            ) : (
                                                <button
                                                    className={styles.actionBtn}
                                                    onClick={() => handleCalculateHash("md5")}
                                                >
                                                    Calculate MD5
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className={`${styles.row} ${styles.rowAlignTop}`}>
                                        <span className={styles.rowLabel}>SHA-256</span>
                                        <div className={`${styles.rowValue} ${styles.hashValueContainer}`}>
                                            {sha256HashLoading ? (
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                                    <span style={{ fontStyle: "italic", color: "#666" }}>Calculating...</span>
                                                    <button 
                                                        className={styles.cancelBtnSmall} 
                                                        onClick={() => handleCancelOperation()}
                                                        title="Cancel calculation"
                                                    >
                                                        ✕
                                                    </button>
                                                </div>
                                            ) : sha256Hash ? (
                                                <code className={styles.mono} style={{ fontSize: 11, wordBreak: "break-all" }}>
                                                    {sha256Hash}
                                                </code>
                                            ) : (
                                                <button
                                                    className={styles.actionBtn}
                                                    onClick={() => handleCalculateHash("sha256")}
                                                >
                                                    Calculate SHA-256
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {normalizedEntry.is_dir && activeTab === "largest_files" && (
                        <div className={styles.rowGroup}>
                            <div className={styles.storageSectionHeader}>
                                <p className={styles.sectionLabel}>Largest Files</p>
                                <div className={styles.storageActionHeader}>
                                    {isScanning ? (
                                        <span className={styles.storageScanningStatus}>
                                            {topFiles.length > 0 ? "Updating…" : "Scanning…"}
                                        </span>
                                    ) : lastScanned ? (
                                        <span className={styles.storageLastScanned}>
                                            Scanned: {formatScanTime(lastScanned)}
                                        </span>
                                    ) : null}
                                    <button
                                        className={`${styles.storageRefreshBtn} ${isScanning ? styles.refreshing : ""}`}
                                        onClick={() => { performScan(true); }}
                                        disabled={isScanning}
                                        title="Force rescan folder"
                                    >
                                        <img src="/assets/outlined-icons/new-icons/arrows-clockwise.svg" alt="Refresh" />
                                    </button>
                                </div>
                            </div>

                            <div className={styles.largestFilesList}>
                                {isScanning && topFiles.length === 0 ? (
                                    <div className={styles.storageScanningState}>
                                        <div className={styles.storageScanningBar} />
                                    </div>
                                ) : topFiles.length > 0 ? (
                                    <div className={styles.largestFilesScrollArea}>
                                        {topFiles.map((file, idx) => (
                                            <div
                                                key={idx}
                                                className={styles.largestFileItem}
                                                onClick={(e) => handleFileClick(e, file)}
                                                title={`Click to open in left panel\nCtrl + Click to open in right panel`}
                                            >
                                                <div className={styles.largestFileInfo}>
                                                    <p className={styles.largestFileName}>{file.name}</p>
                                                    <p className={styles.largestFilePath}>{file.path}</p>
                                                </div>
                                                <span className={styles.largestFileSize}>{formatBytes(file.size)}</span>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className={styles.storageLastScanned} style={{ padding: "8px 0" }}>
                                        No significant large files found.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className={styles.footer}>
                    {!normalizedEntry.is_dir && (
                        <button
                            className={styles.footerBtn}
                            onClick={() => handleRevealInExplorer(normalizedEntry.path)}
                        >
                            Reveal in Explorer
                        </button>
                    )}
                    <button
                        className={styles.footerBtn}
                        onClick={onClose}
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};
