import React, { useEffect, useState, useCallback } from "react";
import { DirectoryEntry } from "../../../../../store/useAppStore";
import {
    handleRevealInExplorer,
    getExtendedMetadata,
    calculateFolderSize,
    calculateFileHash,
    ExtendedMetadata,
    FolderSizeResult
} from "../../../../../ipc/commands";
import styles from "./detailsModal.module.css";
import { formatBytes } from "../../../../../utils/formatters";

interface DetailsModalProps {
    entry: DirectoryEntry;
    onClose: () => void;
}

function formatTimestamp(ts: number | null | undefined): string {
    if (!ts) return "—";
    return new Date(ts * 1000).toLocaleString();
}

export const DetailsModal: React.FC<DetailsModalProps> = ({ entry, onClose }) => {
    // Close on Escape
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    const [extMeta, setExtMeta] = useState<ExtendedMetadata | null>(null);

    const [folderSize, setFolderSize] = useState<FolderSizeResult | null>(null);
    const [folderSizeLoading, setFolderSizeLoading] = useState(false);

    const [md5Hash, setMd5Hash] = useState<string | null>(null);
    const [md5HashLoading, setMd5HashLoading] = useState(false);

    const [sha256Hash, setSha256Hash] = useState<string | null>(null);
    const [sha256HashLoading, setSha256HashLoading] = useState(false);

    useEffect(() => {
        let mounted = true;

        // Fetch small extended metadata immediately
        getExtendedMetadata(entry.path).then((meta) => {
            if (mounted) setExtMeta(meta);
        }).catch(console.error);

        // Fetch folder size async if it's a directory
        if (entry.is_dir) {
            setFolderSizeLoading(true);
            calculateFolderSize(entry.path)
                .then((res) => {
                    if (mounted) setFolderSize(res);
                })
                .catch(console.error)
                .finally(() => {
                    if (mounted) setFolderSizeLoading(false);
                });
        }

        return () => { mounted = false; };
    }, [entry.path, entry.is_dir]);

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

    const ext = entry.ext ? `.${entry.ext}` : null;
    const fileName = entry.is_dir ? entry.name : entry.name_no_ext;
    const shortPath = entry.path.length > 56
        ? "…" + entry.path.slice(-56)
        : entry.path;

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
                    </div>
                    <button className={styles.closeBtn} onClick={onClose} title="Close (Esc)">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className={styles.body}>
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

                    <p className={styles.sectionLabel}>Location</p>

                    <div className={styles.row}>
                        <span className={styles.rowLabel}>Full path</span>
                        <span className={`${styles.rowValue} ${styles.mono}`} title={entry.path}>
                            {entry.path}
                        </span>
                    </div>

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
                                <span className={styles.rowLabel}>Size on Disk</span>
                                <span className={styles.rowValue}>
                                    {folderSizeLoading ? (
                                        <span style={{ fontStyle: "italic", opacity: 0.7 }}>Calculating...</span>
                                    ) : folderSize ? (
                                        <span className={styles.accent}>{formatBytes(folderSize.total_bytes)}</span>
                                    ) : (
                                        "—"
                                    )}
                                </span>
                            </div>
                            <div className={styles.row}>
                                <span className={styles.rowLabel}>Contains</span>
                                <span className={styles.rowValue}>
                                    {folderSizeLoading ? (
                                        "—"
                                    ) : folderSize ? (
                                        `${folderSize.file_count.toLocaleString()} Files, ${folderSize.folder_count.toLocaleString()} Folders`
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
