import React, { useCallback, useEffect } from "react";
import styles from "../dashboard.module.css";
import { formatBytes } from "../../../../utils/formatters";

export interface DriveModalData {
    available_space: number;
    total_space: number;
    mount_point: string;
    short_label: string;
    removable: boolean;
}

export function DriveDetailsModal({ drive, onClose }: { drive: DriveModalData; onClose: () => void }) {
    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === "Escape") onClose();
    }, [onClose]);

    useEffect(() => {
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [handleKeyDown]);

    const usedSpace = drive.total_space - drive.available_space;
    const percentUsed = drive.total_space > 0 ? (usedSpace / drive.total_space) * 100 : 0;

    const radius = 45;
    const circumference = 2 * Math.PI * radius;
    const usedArc = (percentUsed / 100) * circumference;
    const freeArc = circumference - usedArc;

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
                    <p className={styles.driveSectionLabel}>Storage</p>
                    <div className={styles.donutContainer}>
                        <svg className={styles.donutSvg} viewBox="0 0 120 120">
                            <circle cx="60" cy="60" r={radius} fill="none" stroke="#282828" strokeWidth="14" />
                            <circle cx="60" cy="60" r={radius} fill="none" stroke={usedColor} strokeWidth="14"
                                strokeDasharray={`${usedArc} ${freeArc}`} strokeLinecap="round" />
                            <text x="60" y="56" textAnchor="middle" fill="#d4d4d4" fontSize="16" fontWeight="600"
                                style={{ transform: "rotate(90deg)", transformOrigin: "60px 60px" }}>
                                {percentUsed.toFixed(0)}%
                            </text>
                            <text x="60" y="72" textAnchor="middle" fill="#606060" fontSize="9"
                                style={{ transform: "rotate(90deg)", transformOrigin: "60px 60px" }}>
                                used
                            </text>
                        </svg>
                        <div className={styles.donutLegend}>
                            <div className={styles.legendItem}>
                                <div className={styles.legendDot} style={{ backgroundColor: usedColor }} />
                                <span>Used</span>
                                <span className={styles.legendValue}>{formatBytes(usedSpace)}</span>
                            </div>
                            <div className={styles.legendItem}>
                                <div className={styles.legendDot} style={{ backgroundColor: "#3a3a3a" }} />
                                <span>Free</span>
                                <span className={styles.legendValue}>{formatBytes(drive.available_space)}</span>
                            </div>
                        </div>
                    </div>

                    <p className={styles.driveSectionLabel}>Details</p>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Total capacity</span>
                        <span className={styles.driveRowValue}>{formatBytes(drive.total_space)}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Used space</span>
                        <span className={styles.driveRowValue}>{formatBytes(usedSpace)}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Free space</span>
                        <span className={`${styles.driveRowValue} ${styles.accent}`}>{formatBytes(drive.available_space)}</span>
                    </div>
                    <div className={styles.driveRow}>
                        <span className={styles.driveRowLabel}>Usage</span>
                        <span className={styles.driveRowValue}>{percentUsed.toFixed(1)}%</span>
                    </div>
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
