
import React from "react";
import { DirectoryEntry } from "../../../../store/useAppStore";
import { EntryIcon } from "./EntryIcon";
import styles from "../panel.module.css";

interface FileEntryProps {
    entry: DirectoryEntry;
    isSelected: boolean;
    isEditing: boolean;
    displayMode: "list" | "grid";
    theme: string;
    isScrolling?: boolean;
    onSelect: (e: React.MouseEvent) => void;
    onOpen: (e: React.MouseEvent) => void;
    onContextMenu: (e: React.MouseEvent) => void;
    onAuxClick: (e: React.MouseEvent) => void;
    onRename: (path: string, newName: string) => void;
}

export const FileEntry = React.memo(({
    entry,
    isSelected,
    isEditing,
    displayMode,
    theme,
    isScrolling,
    onSelect,
    onOpen,
    onContextMenu,
    onAuxClick,
    onRename,
}: FileEntryProps) => {

    const handleMouseDown = React.useCallback((e: React.MouseEvent) => {
        // Prevent clearing selection when clicking on an item
        e.stopPropagation();

        // Detect double click via e.detail === 2
        if (e.button === 0 && e.detail === 2) {
            e.preventDefault();
            onOpen(e);
            return;
        }
        // Middle click: prevent autoscroll default browser behaviour
        if (e.button === 1) {
            e.preventDefault();
        }
    }, [onOpen]);

    const handleMouseUp = React.useCallback((e: React.MouseEvent) => {
        if (e.button === 1) {
            e.preventDefault();
            e.stopPropagation();
            onAuxClick(e);
        }
    }, [onAuxClick]);

    const itemClassName = displayMode === "list"
        ? `${styles.fileRow} ${isSelected ? styles.selected : ""} ${isEditing ? styles.editing : ""}`
        : `${styles.gridItem} ${isSelected ? styles.selected : ""} ${isEditing ? styles.editing : ""}`;

    return (
        <div
            className={itemClassName}
            onClick={onSelect}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onContextMenu={onContextMenu}
            title={entry.name}
        >
            {displayMode === "list" ? (
                <>
                    <div className={styles.fileName}>
                        <EntryIcon entry={entry} theme={theme} isScrolling={isScrolling} />
                        {isEditing ? (
                            <input
                                autoFocus
                                defaultValue={entry.name_no_ext}
                                onFocus={(e) => e.target.select()}
                                onBlur={(e) => onRename(entry.path, e.target.value)}
                                onKeyDown={(e) => { if (e.key === "Enter") onRename(entry.path, e.currentTarget.value); }}
                                className={styles.inlineInput}
                            />
                        ) : (
                            <span>{entry.name_no_ext}</span>
                        )}
                    </div>
                    <div className={styles.fileExt}>{entry.ext}</div>
                    <div className={styles.fileSize}>{entry.formatted_size}</div>
                    <div className={styles.fileModified}>{entry.formatted_date}</div>
                </>
            ) : (
                <>
                    <div className={styles.gridItemIcon}>
                        <EntryIcon entry={entry} theme={theme} variant="large" isScrolling={isScrolling} />
                    </div>
                    {isEditing ? (
                        <input
                            autoFocus
                            defaultValue={entry.name_no_ext}
                            onFocus={(e) => e.target.select()}
                            onBlur={(e) => onRename(entry.path, e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") onRename(entry.path, e.currentTarget.value); }}
                            className={styles.inlineInput}
                        />
                    ) : (
                        <span>{entry.name_no_ext}</span>
                    )}
                </>
            )}
        </div>
    );
});
