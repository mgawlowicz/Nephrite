import React from "react";
import styles from "./DashboardCard.module.css";
import { useAppStore } from "../../../../store/useAppStore";

export type CardStatus = "active" | "connected" | "coming-soon" | "disabled";

export interface DashboardCardProps {
    /** Card title, e.g. "Disk (C:)" or "Google Drive" */
    title: string;
    /** Subtitle text, e.g. "42 GB free" or "Coming soon" */
    subtitle?: string;
    /** Second subtitle line, e.g. "host:port" for FTP */
    subtitle2?: string;
    /** Icon src path */
    icon: string;
    /** Optional CSS filter applied to the icon (e.g. for coloring FTP icons) */
    iconFilter?: string;
    /** If true, the icon uses a CSS mask with color instead of direct <img>. Used for collection colors. */
    iconMask?: { color: string };
    /** Usage percentage 0-100 for progress bar. Omit to hide progress bar. */
    progress?: number;
    /** Card status controls opacity and interactivity */
    status?: CardStatus;
    /** Full-width tooltip */
    tooltip?: string;
    /** Click handler — omit for non-interactive cards */
    onClick?: (e: React.MouseEvent) => void;
    /** Details icon click handler — shows the info icon in top-right corner */
    onDetailsClick?: (e: React.MouseEvent) => void;
    /** Optional context menu handler */
    onContextMenu?: (e: React.MouseEvent) => void;
    /** Number of files (optional) */
    files?: number;
    /** Number of folders (optional) */
    folders?: number;
    /** Formatted total size string (optional) */
    sizeStr?: string;
    /** Boolean if currently scanning */
    isScanning?: boolean;
}

function getProgressClass(percent: number): string {
    if (percent > 90) return "danger";
    if (percent > 75) return "warning";
    return "normal";
}

function formatCount(count: number): string {
    if (count >= 1_000_000) {
        return (count / 1_000_000).toFixed(1) + "M";
    }
    if (count >= 1_000) {
        return (count / 1_000).toFixed(1) + "K";
    }
    return count.toString();
}

export default function DashboardCard({
    title,
    subtitle,
    subtitle2,
    icon,
    iconFilter,
    iconMask,
    progress,
    status = "active",
    tooltip,
    onClick,
    onDetailsClick,
    onContextMenu,
    files,
    folders,
    sizeStr,
    isScanning,
}: DashboardCardProps) {
    const theme = useAppStore((state) => state.theme);
    const isDark = theme === "dark";

    const isDisabled = status === "coming-soon" || status === "disabled";
    const cardStyle: React.CSSProperties = isDisabled
        ? { opacity: 0.5, cursor: "not-allowed" }
        : {};

    return (
        <div
            className={styles.card}
            style={cardStyle}
            onClick={isDisabled ? undefined : onClick}
            onContextMenu={isDisabled ? undefined : onContextMenu}
            title={tooltip}
        >
            {/* Details icon – visible on hover */}
            {onDetailsClick && !isDisabled && (
                <div
                    className={styles.detailsIcon}
                    onClick={(e) => {
                        e.stopPropagation();
                        onDetailsClick(e);
                    }}
                    title="Details"
                />
            )}

            <div className={styles.cardHeader}>
                {iconMask ? (
                    <div
                        className={styles.icon}
                        style={{
                            backgroundColor: iconMask.color,
                            WebkitMaskImage: `url(${icon})`,
                            maskImage: `url(${icon})`,
                            WebkitMaskRepeat: "no-repeat",
                            maskRepeat: "no-repeat",
                            WebkitMaskPosition: "center",
                            maskPosition: "center",
                            WebkitMaskSize: "contain",
                            maskSize: "contain",
                        }}
                    />
                ) : iconFilter ? (
                    <img
                        src={icon}
                        className={styles.icon}
                        style={{ filter: iconFilter }}
                        alt=""
                    />
                ) : (
                    <img
                        src={icon}
                        className={`${styles.icon} ${!isDark ? styles.iconDark : ""}`}
                        alt=""
                    />
                )}
                <span>{title}</span>
            </div>

            {subtitle && (
                <div className={status === "connected" ? styles.cardSubAccent : styles.cardSub}>
                    {subtitle}
                </div>
            )}
            {subtitle2 && <div className={styles.cardSub}>{subtitle2}</div>}

            {progress !== undefined && (
                <div className={styles.progressTrack}>
                    <div
                        className={`${styles.progressFill} ${styles[getProgressClass(progress)]}`}
                        style={{ width: `${progress}%` }}
                    />
                </div>
            )}

            {(sizeStr || isScanning) && (
                <div className={styles.cardSub}>
                    {isScanning ? (
                        <span style={{ fontStyle: "italic", opacity: 0.8 }}>Calculating size...</span>
                    ) : (
                        <span>
                            {sizeStr}
                            {files !== undefined && folders !== undefined && (
                                <span style={{ opacity: 0.9 }}>
                                    {` • ${formatCount(files)} files, ${formatCount(folders)} folders`}
                                </span>
                            )}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

