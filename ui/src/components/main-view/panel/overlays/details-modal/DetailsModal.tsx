import React, { useEffect, useState, useCallback, useMemo } from "react";
import { DirectoryEntry } from "../../../../../store/useAppStore";
import {
    handleRevealInExplorer,
    getExtendedMetadata,
    calculateFolderSize,
    calculateFileHash,
    ExtendedMetadata,
    FolderSizeResult,
    scanDriveCategories,
    StorageScanResultWrapper,
    setPanelPath,
    TopFileEntry
} from "../../../../../ipc/commands";
import styles from "./detailsModal.module.css";
import { formatBytes } from "../../../../../utils/formatters";
import { useAppStore } from "../../../../../store/useAppStore";

interface DetailsModalProps {
    entry: DirectoryEntry;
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

function formatTimestamp(ts: number | null | undefined): string {
    if (!ts) return "—";
    return new Date(ts * 1000).toLocaleString();
}

interface FolderCacheEntry {
    categories: StorageCategory[];
    folderSize: FolderSizeResult;
    lastScanned: number;
    topFiles: TopFileEntry[];
}

const FRONTEND_CACHE: Record<string, FolderCacheEntry> = {};

type TabType = "overview" | "largest_files";

export const DetailsModal: React.FC<DetailsModalProps> = ({ entry, onClose }) => {
    // Attempt to load from frontend instantaneous cache
    const cached = useMemo(() => FRONTEND_CACHE[entry.path], [entry.path]);

    // Close on Escape
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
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

    const leftSortKey = useAppStore((s) => s.leftPanel.sortKey);
    const leftSortDir = useAppStore((s) => s.leftPanel.sortDir);
    const rightSortKey = useAppStore((s) => s.rightPanel.sortKey);
    const rightSortDir = useAppStore((s) => s.rightPanel.sortDir);

    const handleFileClick = async (e: React.MouseEvent, file: TopFileEntry) => {
        const lastSep = Math.max(file.path.lastIndexOf("/"), file.path.lastIndexOf("\\"));
        if (lastSep <= 0) return;
        const parentDir = file.path.substring(0, lastSep);
        const panelId = e.ctrlKey || e.metaKey ? "right" : "left";
        const sortKey = panelId === "right" ? rightSortKey : leftSortKey;
        const sortDir = panelId === "right" ? rightSortDir : leftSortDir;
        onClose();
        try {
            await setPanelPath(panelId, parentDir, sortKey, sortDir);
            // Small delay to let the panel load before selecting
            setTimeout(() => {
                useAppStore.getState().selectSingle(panelId, file.path);
            }, 200);
        } catch (err) {
            console.error("Failed to navigate to file location:", err);
        }
    };

    const performScan = useCallback((forceRefresh: boolean = false) => {
        if (!entry.is_dir) return;

        setIsScanning(true);
        scanDriveCategories(entry.path, forceRefresh)
            .then((res: StorageScanResultWrapper) => {
                const mapped: StorageCategory[] = res.categories.map((r) => ({
                    id: r.id as StorageCategoryId,
                    label: r.label,
                    size: r.size,
                    color: r.color,
                }));
                setCategories(mapped);
                setLastScanned(res.last_scanned);
                setTopFiles(res.top_files);

                // Update cache
                if (!FRONTEND_CACHE[entry.path]) {
                    FRONTEND_CACHE[entry.path] = {} as any;
                }
                FRONTEND_CACHE[entry.path].categories = mapped;
                FRONTEND_CACHE[entry.path].lastScanned = res.last_scanned;
                FRONTEND_CACHE[entry.path].topFiles = res.top_files;
            })
            .catch((err) => {
                console.error("Failed to scan folder categories:", err);
            })
            .finally(() => {
                setIsScanning(false);
            });
    }, [entry.path, entry.is_dir]);

    useEffect(() => {
        let mounted = true;

        // Fetch small extended metadata immediately
        getExtendedMetadata(entry.path).then((meta) => {
            if (mounted) setExtMeta(meta);
        }).catch(console.error);

        // Fetch folder size async if it's a directory
        if (entry.is_dir) {
            if (!cached) setFolderSizeLoading(true);
            calculateFolderSize(entry.path)
                .then((res) => {
                    if (mounted) {
                        setFolderSize(res);
                        // Update cache
                        if (!FRONTEND_CACHE[entry.path]) {
                            FRONTEND_CACHE[entry.path] = {} as any;
                        }
                        FRONTEND_CACHE[entry.path].folderSize = res;
                    }
                })
                .catch(console.error)
                .finally(() => {
                    if (mounted) setFolderSizeLoading(false);
                });

            performScan(false);
        }

        return () => { mounted = false; };
    }, [entry.path, entry.is_dir, performScan, cached]);

    const handleCalculateHash = async (algo: "md5" | "sha256") => {
        if (algo === "md5") {
            setMd5HashLoading(true);
            setMd5Hash(null);
        } else {
            setSha256HashLoading(true);
            setSha256Hash(null);
        }

        try {
            const hash = await calculateFileHash(entry.path, algo);
            if (algo === "md5") setMd5Hash(hash);
            else setSha256Hash(hash);
        } catch (e) {
            console.error(e);
            if (algo === "md5") setMd5Hash("Error calculating md5");
            else setSha256Hash("Error calculating sha256");
        } finally {
            if (algo === "md5") setMd5HashLoading(false);
            else setSha256HashLoading(false);
        }
    };

    const segments = useMemo(() => {
        if (!entry.is_dir) return [];
        const total = folderSize?.total_bytes || 0;

        if (categories.length === 0) {
            return Object.entries(CATEGORY_DEFAULTS).map(([key, val]) => ({
                id: key as StorageCategoryId,
                label: val.label,
                size: 0,
                color: val.color,
                percent: 0,
            }));
        }

        return categories.map((c) => {
            const p = total > 0 ? (c.size / total) * 100 : 0;
            return {
                ...c,
                percent: Number(p.toFixed(3)),
            };
        });
    }, [categories, folderSize, entry.is_dir]);

    const ext = entry.ext ? `.${entry.ext}` : null;
    const fileName = entry.is_dir ? entry.name : entry.name_no_ext;

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>

                {/* Header */}
                <div className={styles.header}>
                    <div className={styles.headerIcon}>
                        {entry.is_dir ? (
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
                        <p className={styles.headerName}>
                            {fileName}{ext && <span style={{ color: "#555" }}>{ext}</span>}
                        </p>
                        <p className={styles.headerSub}>{entry.path}</p>
                    </div>
                    <button className={styles.closeBtn} onClick={onClose} title="Close (Esc)">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                {entry.is_dir && (
                    <div className={styles.tabs}>
                        <button
                            className={`${styles.tab} ${activeTab === "overview" ? styles.active : ""}`}
                            onClick={() => setActiveTab("overview")}
                        >
                            Overview
                        </button>
                        <button
                            className={`${styles.tab} ${activeTab === "largest_files" ? styles.active : ""}`}
                            onClick={() => setActiveTab("largest_files")}
                        >
                            Largest Files
                        </button>
                    </div>
                )}

                {/* Body */}
                <div className={styles.body}>
                    {activeTab === "overview" && (
                        <>
                            <p className={styles.sectionLabel}>General</p>

                            <div className={styles.row}>
                                <span className={styles.rowLabel}>Type</span>
                                <span className={styles.rowValue}>
                                    <span className={`${styles.badge} ${entry.is_dir ? styles.badgeFolder : styles.badgeFile}`}>
                                        {entry.is_dir ? "Folder" : "File"}
                                    </span>
                                    {entry.restricted && (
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

                            {!entry.is_dir && ext && (
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Extension</span>
                                    <span className={`${styles.rowValue} ${styles.mono}`}>{ext}</span>
                                </div>
                            )}

                            {!entry.is_dir && (
                                <div className={styles.row}>
                                    <span className={styles.rowLabel}>Size</span>
                                    <span className={`${styles.rowValue} ${styles.accent}`}>
                                        {entry.formatted_size || formatBytes(entry.size)}
                                    </span>
                                </div>
                            )}

                            {entry.is_dir && (
                                <>
                                    <div className={styles.storageSectionHeader}>
                                        <p className={styles.sectionLabel}>Storage</p>
                                        <div className={styles.storageActionHeader}>
                                            {isScanning ? (
                                                <span className={styles.storageScanningStatus}>
                                                    {categories.length > 0 ? "Updating…" : "Scanning…"}
                                                </span>
                                            ) : lastScanned ? (
                                                <span className={styles.storageLastScanned}>
                                                    Scanned: {new Date(lastScanned).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                            ) : null}
                                            <button
                                                className={`${styles.storageRefreshBtn} ${isScanning ? styles.refreshing : ""}`}
                                                onClick={() => performScan(true)}
                                                disabled={isScanning}
                                                title="Force rescan folder"
                                            >
                                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                                    <path d="M3 3v5h5" />
                                                    <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                                                    <path d="M16 16h5v5" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>

                                    <div className={styles.storageUsageSummary}>
                                        <span className={styles.storageUsageValue} style={{ color: "var(--dash-accent, #A3D957)" }}>
                                            {folderSizeLoading ? "..." : formatBytes(folderSize?.total_bytes || 0)}
                                        </span>
                                        <span className={styles.storageUsageTotal}>Used on Disk</span>
                                    </div>

                                    {/* Stacked horizontal bar */}
                                    {isScanning && categories.length === 0 ? (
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
                                            <div className={styles.storageScanningBar} />
                                        </div>
                                    )}

                                    {/* Legend Grid */}
                                    <div className={styles.storageLegendGrid}>
                                        {segments.map((seg) => (
                                            <div key={seg.id} className={styles.storageLegendItem}>
                                                <div
                                                    className={styles.storageLegendDot}
                                                    style={{ backgroundColor: seg.color }}
                                                />
                                                <span className={styles.storageLegendLabel}>{seg.label}</span>
                                                <span className={styles.storageLegendSize}>
                                                    {(isScanning && categories.length === 0) ? "..." : formatBytes(seg.size)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}

                            <p className={styles.sectionLabel}>Dates</p>

                            <div className={styles.row}>
                                <span className={styles.rowLabel}>Created</span>
                                <span className={styles.rowValue}>
                                    {extMeta ? formatTimestamp(extMeta.created) : "Loading..."}
                                </span>
                            </div>

                            <div className={styles.row}>
                                <span className={styles.rowLabel}>Modified</span>
                                <span className={styles.rowValue}>
                                    {formatTimestamp(entry.modified)}
                                </span>
                            </div>

                            <div className={styles.row}>
                                <span className={styles.rowLabel}>Accessed</span>
                                <span className={styles.rowValue}>
                                    {extMeta ? formatTimestamp(extMeta.accessed) : "Loading..."}
                                </span>
                            </div>

                            {entry.is_dir && (
                                <>
                                    <p className={styles.sectionLabel}>Contents</p>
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
                                </>
                            )}

                            {!entry.is_dir && (
                                <>
                                    <p className={styles.sectionLabel}>Integrity</p>

                                    <div className={styles.row} style={{ alignItems: "flex-start" }}>
                                        <span className={styles.rowLabel}>MD5</span>
                                        <span className={styles.rowValue} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                                            {md5HashLoading ? (
                                                <span style={{ fontStyle: "italic", opacity: 0.7 }}>Calculating...</span>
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
                                        </span>
                                    </div>

                                    <div className={styles.row} style={{ alignItems: "flex-start" }}>
                                        <span className={styles.rowLabel}>SHA-256</span>
                                        <span className={styles.rowValue} style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                                            {sha256HashLoading ? (
                                                <span style={{ fontStyle: "italic", opacity: 0.7 }}>Calculating...</span>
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
                                        </span>
                                    </div>
                                </>
                            )}
                        </>
                    )}

                    {entry.is_dir && activeTab === "largest_files" && (
                        <>
                            <div className={styles.storageSectionHeader}>
                                <p className={styles.sectionLabel}>Largest Files</p>
                                <div className={styles.storageActionHeader}>
                                    {isScanning ? (
                                        <span className={styles.storageScanningStatus}>
                                            {topFiles.length > 0 ? "Updating…" : "Scanning…"}
                                        </span>
                                    ) : lastScanned ? (
                                        <span className={styles.storageLastScanned}>
                                            Scanned: {new Date(lastScanned).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                    ) : null}
                                    <button
                                        className={`${styles.storageRefreshBtn} ${isScanning ? styles.refreshing : ""}`}
                                        onClick={() => performScan(true)}
                                        disabled={isScanning}
                                        title="Force rescan folder"
                                    >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                                            <path d="M3 3v5h5" />
                                            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                                            <path d="M16 16h5v5" />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            {isScanning && topFiles.length === 0 ? (
                                <div className={styles.storageScanningState} style={{ marginTop: '12px' }}>
                                    <div className={styles.storageScanningBar} />
                                </div>
                            ) : topFiles.length > 0 ? (
                                <div className={styles.largestFilesList}>
                                    {topFiles.map((file, idx) => (
                                        <div
                                            key={idx}
                                            className={styles.largestFileItem}
                                            onClick={(e) => handleFileClick(e, file)}
                                            title={`Click to open in left panel\nCtrl+Click to open in right panel`}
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
                        </>
                    )}
                </div>

                {/* Footer */}
                <div className={styles.footer}>
                    <button
                        className={styles.footerBtn}
                        onClick={() => handleRevealInExplorer(entry.path)}
                    >
                        Reveal in Explorer
                    </button>
                    <button
                        className={`${styles.footerBtn} ${styles.footerBtnAccent}`}
                        onClick={onClose}
                    >
                        Close
                    </button>
                </div>

            </div>
        </div>
    );
};
