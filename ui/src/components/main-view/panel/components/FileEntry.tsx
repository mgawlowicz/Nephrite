
import React from "react";
import { DirectoryEntry } from "../../../../store/useAppStore";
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
        ? `${listStyles.fileRow} ${isSelected ? listStyles.selected : ""} ${isEditing ? baseStyles.editing : ""}`
        : `${gridStyles.gridItem} ${isSelected ? gridStyles.selected : ""} ${isEditing ? baseStyles.editing : ""}`;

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
                    <div className={listStyles.fileName}>
                        <EntryIcon entry={entry} isScrolling={isScrolling} />
                        {isEditing ? (
                            <input
                                autoFocus
                                defaultValue={entry.name_no_ext}
                                onFocus={(e) => e.target.select()}
                                onBlur={(e) => onRename(entry.path, e.target.value)}
                                onKeyDown={(e) => { if (e.key === "Enter") onRename(entry.path, e.currentTarget.value); }}
                                className={baseStyles.inlineInput}
                            />
                        ) : (
                            <span>{entry.name_no_ext}</span>
                        )}
                    </div>
                    <div className={listStyles.fileExt}>{entry.ext}</div>
                    <div className={listStyles.fileSize}>{entry.formatted_size}</div>
                    <div className={listStyles.fileOwner}>user</div>
                    <div className={listStyles.filePermissions}>rwxr-xr-x</div>
                    <div className={listStyles.fileCreated}>{entry.formatted_date}</div>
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
                            onFocus={(e) => e.target.select()}
                            onBlur={(e) => onRename(entry.path, e.target.value)}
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
