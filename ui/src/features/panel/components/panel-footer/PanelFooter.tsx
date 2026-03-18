import React from "react";
import { AppState } from "../../../../store/types";
import { useAppStore } from "../../../../store/useAppStore";
import styles from "./panel-footer.module.css";
import { DirectoryEntry } from "../../../../ipc/types";

interface PanelFooterProps {
    panelId: string;
    entries: DirectoryEntry[];
}

export const PanelFooter: React.FC<PanelFooterProps> = ({ panelId, entries }) => {
    const panel = useAppStore((state: AppState) => state.panels[panelId]);

    if (!panel) return null;

    const formatSize = (bytes: number): string => {
        if (bytes === 0) return "0 B";
        const units = ["B", "KB", "MB", "GB", "TB"];
        const i = Math.floor(Math.log(bytes) / Math.log(1024));
        return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
    };

    const getSelectionStats = () => {
        const selectedEntries = entries.filter((e) => panel.selected.includes(e.path));
        const selectedFolders = selectedEntries.filter((e) => e.is_dir).length;
        const selectedFiles = selectedEntries.filter((e) => !e.is_dir).length;
        const totalFolders = entries.filter((e) => e.is_dir).length;
        const totalFiles = entries.filter((e) => !e.is_dir).length;
        const selectedSize = selectedEntries.filter((e) => !e.is_dir).reduce((sum, e) => sum + e.size, 0);

        if (selectedEntries.length === 0) {
            return `${totalFolders} folders, ${totalFiles} files`;
        }

        return `${selectedFolders}/${totalFolders} folders, ${selectedFiles}/${totalFiles} files, ${formatSize(selectedSize)} selected`;
    };

    return (
        <div className={styles.footer}>
            <div className={styles.selectionInfo}>
                {getSelectionStats()}
            </div>
            {panel.availableSpace !== null && (
                <div className={styles.freeSpace}>
                    <span>Free Space:</span>
                    <span className={styles.freeValue}>{formatSize(panel.availableSpace)}</span>
                </div>
            )}
        </div>
    );
};
