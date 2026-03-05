
import React from "react";
import { DirectoryEntry } from "../../../../store/useAppStore";
import { FileEntry } from "../components/FileEntry";
import ArrowBendLeftUpIcon from "/assets/outlined-icons/arrow-bend-left-up.svg?react";
import baseStyles from "../panel.module.css";
import gridStyles from "./GridView.module.css";

interface GridViewProps {
    entries: DirectoryEntry[];
    selectedPaths: string[];
    editingPath: string | null;
    isRoot: boolean;
    onSelect: (e: React.MouseEvent, path: string) => void;
    onGoUp: () => void;
    onOpen: (entry: DirectoryEntry) => void;
    onContextMenu: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onAuxClick: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onRename: (path: string, newName: string) => void;
}

export const GridView = ({
    entries,
    selectedPaths,
    editingPath,
    isRoot,
    onSelect,
    onGoUp,
    onOpen,
    onContextMenu,
    onAuxClick,
    onRename,
}: GridViewProps) => {
    return (
        <div className={gridStyles.fileGridWrapper}>
            <div className={gridStyles.fileGrid}>
                {!isRoot && (
                    <div
                        className={gridStyles.gridItem}
                        onMouseDown={(e) => {
                            e.stopPropagation();
                            if (e.button === 0 && e.detail === 2) {
                                e.preventDefault();
                                onGoUp();
                            }
                        }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className={gridStyles.gridItemIcon}>
                            <ArrowBendLeftUpIcon
                                style={{ width: "32px", height: "32px", fill: "var(--panel-icon)" }}
                            />
                        </div>
                        <span>..</span>
                    </div>
                )}
                {entries.map((entry) => (
                    <FileEntry
                        key={entry.path}
                        entry={entry}
                        isSelected={selectedPaths.includes(entry.path)}
                        isEditing={editingPath === entry.path}
                        displayMode="grid"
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
