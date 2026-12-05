
import React from "react";
import { DirectoryEntry } from "../../../ipc/types";
import { EntryIcon } from "./EntryIcon";
import baseStyles from "../panel.module.css";
import listStyles from "../views/ListView.module.css";
import gridStyles from "../views/GridView.module.css";

interface FileEntryProps {
    entry: DirectoryEntry;
    isSelected: boolean;
    isEditing: boolean;
    displayMode: "list" | "grid";
    isScrolling?: boolean;
    onSelect: (e?: React.MouseEvent | React.KeyboardEvent) => void;
    onOpen: (e?: React.MouseEvent | React.KeyboardEvent) => void;
    onContextMenu: (e: React.MouseEvent) => void;
    onAuxClick: (e: React.MouseEvent) => void;
    onRename: (path: string, newName: string) => void;
}

export const FileEntry = React.memo(({
    entry,
    isSelected,
    isEditing,
    displayMode,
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

        // Select on first click
        onSelect(e);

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
    }, [onOpen, onSelect]);

    const handleMouseUp = React.useCallback((e: React.MouseEvent) => {
        if (e.button === 1) {
            e.preventDefault();
            e.stopPropagation();
            onAuxClick(e);
        }
    }, [onAuxClick]);

    const itemClassName = displayMode === "list"
        ? `${listStyles.fileRow} ${isSelected ? listStyles.selected : ""} ${isEditing ? baseStyles.editing : ""}`
        : `${gridStyles.gridItem} ${isSelected ? gridStyles.selected : ""} ${isEditing ? baseStyles.editing : ""}`;

    const handleKeyDown = React.useCallback((e: React.KeyboardEvent) => {
        if (isEditing) return;

        if (e.key === "Enter") {
            e.preventDefault();
            onOpen(e);
        }
    }, [isEditing, onOpen]);

    return (
        <div
            className={itemClassName}
            onMouseDown={handleMouseDown}
            onMouseUp={handleMouseUp}
            onContextMenu={onContextMenu}
            onKeyDown={handleKeyDown}
            tabIndex={0}
            role="gridcell"
            aria-selected={isSelected}
            style={entry.offline ? { opacity: 0.55 } : undefined}
            title={entry.offline ? `${entry.name} (Offline)` : entry.name}
        >
            {displayMode === "list" ? (
                <>
                    <div className={listStyles.fileName}>
                        <EntryIcon entry={entry} isScrolling={isScrolling} />
                        {isEditing ? (
                            <input
                                autoFocus
                                defaultValue={entry.name_no_ext}
                                onFocus={(e) => { e.target.select(); }}
                                onBlur={(e) => { onRename(entry.path, e.target.value); }}
                                onKeyDown={(e) => { if (e.key === "Enter") onRename(entry.path, e.currentTarget.value); }}
                                className={baseStyles.inlineInput}
                            />
                        ) : (
                            <span>{entry.name_no_ext}</span>
                        )}
                    </div>
                    <div className={listStyles.fileExt}>{entry.ext}</div>
                    <div className={listStyles.fileSize}>{entry.formatted_size}</div>
                    <div className={listStyles.fileOwner}>{entry.owner}</div>
                    <div className={listStyles.filePermissions}>{entry.permissions}</div>
                    <div className={listStyles.fileCreated}>{entry.formatted_created}</div>
                    <div className={listStyles.fileModified}>{entry.formatted_date}</div>
                </>
            ) : (
                <>
                    <div className={gridStyles.gridItemIcon}>
                        <EntryIcon entry={entry} variant="large" isScrolling={isScrolling} />
                    </div>
                    {isEditing ? (
                        <input
                            autoFocus
                            defaultValue={entry.name_no_ext}
                            onFocus={(e) => { e.target.select(); }}
                            onBlur={(e) => { onRename(entry.path, e.target.value); }}
                            onKeyDown={(e) => { if (e.key === "Enter") onRename(entry.path, e.currentTarget.value); }}
                            className={baseStyles.inlineInput}
                            style={{ textAlign: "center", width: "100%" }}
                        />
                    ) : (
                        <span>{entry.name_no_ext}</span>
                    )}
                </>
            )}
        </div>
    );
});
