import React, { useCallback, useEffect } from "react";
import styles from "./DriveDetailsModal.module.css";
import { ConnectionProfile } from "../../../../ipc/commands";

export interface FtpModalData {
    mount_point: string;
    short_label: string;
    connection?: ConnectionProfile;
}

export function FtpDetailsModal({ drive, onClose }: { drive: FtpModalData; onClose: () => void }) {
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    const conn = drive.connection;
    const connDate = conn?.timestamp ? new Date(conn.timestamp).toLocaleString() : "—";

    return (
        <div className={styles.driveOverlay} onClick={onClose}>
            <div className={styles.driveModal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.driveModalHeader}>
                    <div className={styles.driveModalIconBox}>
                        <img
                            src="/assets/outlined-icons/new-icons/collections-icons/database-fill.svg"
                            className={styles.icon}
                            style={{ filter: "invert(63%) sepia(87%) saturate(2227%) hue-rotate(301deg) brightness(97%) contrast(92%)" }}
                            alt="ftp"
                        />
                    </div>
                    <div className={styles.driveModalTitleWrap}>
                        <div className={styles.driveModalTitle}>{drive.short_label}</div>
                        <div className={styles.driveModalSub}>{conn ? `${conn.protocol}://${conn.host}:${conn.port}` : drive.mount_point}</div>
                    </div>
                    <button className={styles.driveModalClose} onClick={onClose} title="Close (Esc)">
                        ✕
                    </button>
                </div>

                <div className={styles.driveModalBody}>
                    <p className={styles.driveSectionLabel}>Connection</p>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Protocol</span>
                        <span className={styles.driveRowValue}>
                            <span className={`${styles.driveBadge} ${styles.fixed}`}>
                                {conn?.protocol?.toUpperCase() || "FTP"}
                            </span>
                        </span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Host</span>
                        <span className={`${styles.driveRowValue} ${styles.mono}`}>{conn?.host || "—"}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Port</span>
                        <span className={`${styles.driveRowValue} ${styles.mono}`}>{conn?.port || "—"}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Username</span>
                        <span className={styles.driveRowValue}>{conn?.username || "anonymous"}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Label</span>
                        <span className={styles.driveRowValue}>{conn?.label || "—"}</span>
                    </div>

                    <p className={styles.driveSectionLabel}>Details</p>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Internal ID</span>
                        <span className={`${styles.driveRowValue} ${styles.mono}`}>{conn?.id || "—"}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Created</span>
                        <span className={styles.driveRowValue}>{connDate}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Mount point</span>
                        <span className={`${styles.driveRowValue} ${styles.mono}`}>{drive.mount_point}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Storage</span>
                        <span className={styles.driveRowValue} style={{ color: "#606060" }}>Not available for remote connections</span>
                    </div>
                </div>

                <div className={styles.driveModalFooter}>
                    <button className={styles.driveFooterBtn} onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
}
