
import React from "react";
import { DirectoryEntry } from "../../../../store/useAppStore";
import { FileEntry } from "../components/FileEntry";
import baseStyles from "../panel.module.css";
import gridStyles from "./GridView.module.css";

interface GridViewProps {
    entries: DirectoryEntry[];
    selectedPaths: string[];
    editingPath: string | null;
    theme: string;
    onSelect: (e: React.MouseEvent, path: string) => void;
    onOpen: (entry: DirectoryEntry) => void;
    onContextMenu: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onAuxClick: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onRename: (path: string, newName: string) => void;
}

export const GridView = ({
    entries,
    selectedPaths,
    editingPath,
    theme,
    onSelect,
    onOpen,
    onContextMenu,
    onAuxClick,
    onRename,
}: GridViewProps) => {
    return (
        <div className={gridStyles.fileGridWrapper}>
            <div className={gridStyles.fileGrid}>
                {entries.map((entry) => (
                    <FileEntry
                        key={entry.path}
                        entry={entry}
                        isSelected={selectedPaths.includes(entry.path)}
                        isEditing={editingPath === entry.path}
                        displayMode="grid"
                        theme={theme}
                        onSelect={(e) => onSelect(e, entry.path)}
                        onOpen={() => onOpen(entry)}
                        onContextMenu={(e) => onContextMenu(e, entry)}
                        onAuxClick={(e) => onAuxClick(e, entry)}
                        onRename={onRename}
                    />
                ))}
            </div>
        </div>
    );
};
