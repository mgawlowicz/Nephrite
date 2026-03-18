
import React, { useCallback } from "react";
import { VirtuosoGrid } from "react-virtuoso";
import { DirectoryEntry } from "../../../ipc/types";
import { FileEntry } from "../components/FileEntry";
import ArrowBendLeftUpIcon from "/assets/outlined-icons/arrow-bend-left-up.svg?react";
import baseStyles from "../panel.module.css";
import gridStyles from "./GridView.module.css";

interface GridViewProps {
    entries: DirectoryEntry[];
    selectedPaths: string[];
    editingPath: string | null;
    isRoot: boolean;
    onSelect: (e: React.MouseEvent | React.KeyboardEvent | undefined, path: string) => void;
    onGoUp: () => void;
    onOpen: (entry: DirectoryEntry) => void;
    onContextMenu: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onAuxClick: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onRename: (path: string, newName: string) => void;
    panelId: string;
    setActivePanel: (panelId: string) => void;
}

// Custom list container that acts as a CSS Grid
const GridListContainer = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
    ({ style, children, ...props }, ref) => (
        <div
            ref={ref}
            style={style}
            className={gridStyles.fileGrid}
            {...props}
        >
            {children}
        </div>
    )
);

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
    panelId,
    setActivePanel,
}: GridViewProps) => {
    const [isScrolling, setIsScrolling] = React.useState(false);

    const hasGoUp = !isRoot;
    const totalCount = entries.length + (hasGoUp ? 1 : 0);

    const renderItem = useCallback((index: number) => {
        // GoUp tile
        if (index === 0 && hasGoUp) {
            return (
                <div
                    key="go-up"
                    className={gridStyles.gridItem}
                    onMouseDown={(e) => {
                        e.stopPropagation();
                        setActivePanel(panelId);
                        if (e.button === 0 && e.detail === 2) {
                            e.preventDefault();
                            onGoUp();
                        }
                    }}
                    onClick={(e) => {
                        e.stopPropagation();
                        setActivePanel(panelId);
                    }}
                >
                    <div className={gridStyles.gridItemIcon}>
                        <ArrowBendLeftUpIcon
                            style={{ width: "32px", height: "32px", fill: "var(--panel-icon)" }}
                        />
                    </div>
                    <span>..</span>
                </div>
            );
        }

        const entryIndex = index - (hasGoUp ? 1 : 0);
        const entry = entries[entryIndex];
        if (!entry) return null;

        return (
            <FileEntry
                key={entry.path}
                entry={entry}
                isSelected={selectedPaths.includes(entry.path)}
                isEditing={editingPath === entry.path}
                displayMode="grid"
                isScrolling={isScrolling}
                onSelect={(e) => onSelect(e, entry.path)}
                onOpen={() => onOpen(entry)}
                onContextMenu={(e) => onContextMenu(e, entry)}
                onAuxClick={(e) => onAuxClick(e, entry)}
                onRename={onRename}
            />
        );
    }, [entries, selectedPaths, editingPath, hasGoUp, isScrolling, onSelect, onGoUp, onOpen, onContextMenu, onAuxClick, onRename]);

    return (
        <VirtuosoGrid
            className={gridStyles.fileGridWrapper}
            style={{ height: "100%" }}
            totalCount={totalCount}
            isScrolling={setIsScrolling}
            itemContent={renderItem}
            overscan={200}
            components={{
                List: GridListContainer,
                Header: () => <div style={{ height: "4px" }} />,
                Footer: () => <div style={{ height: "16px" }} />,
            }}
        />
    );
};
