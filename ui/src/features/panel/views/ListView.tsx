
import React, { useCallback } from "react";
import { Virtuoso } from "react-virtuoso";
import { DirectoryEntry } from "../../../ipc/types";
import { FileEntry } from "../components/FileEntry";
import ArrowBendLeftUpIcon from "/assets/outlined-icons/arrow-bend-left-up.svg?react";
import baseStyles from "../panel.module.css";
import listStyles from "./ListView.module.css";

interface ListViewProps {
    entries: DirectoryEntry[];
    selectedPaths: string[];
    editingPath: string | null;
    isRoot: boolean;
    isEmpty: boolean;
    panelId: string;
    onSelect: (e: React.MouseEvent | React.KeyboardEvent | undefined, path: string) => void;
    onOpen: (entry: DirectoryEntry | { path: string; is_dir: boolean }) => void;
    onGoUp: () => void;
    onContextMenu: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onAuxClick: (e: React.MouseEvent, entry: DirectoryEntry) => void;
    onRename: (path: string, newName: string) => void;
    setActivePanel: (panelId: string) => void;
}

export const ListView = ({
    entries,
    selectedPaths,
    editingPath,
    isRoot,
    isEmpty,
    panelId,
    onSelect,
    onOpen,
    onGoUp,
    onContextMenu,
    onAuxClick,
    onRename,
    setActivePanel,
}: ListViewProps) => {
    const [isScrolling, setIsScrolling] = React.useState(false);
    // rows: optional GoUp + entries + optional empty message
    const hasGoUp = !isRoot;
    const totalCount = entries.length + (hasGoUp ? 1 : 0) + (isEmpty ? 1 : 0);

    const renderRow = useCallback((index: number) => {
        // GoUp row
        if (index === 0 && hasGoUp) {
            return (
                <div
                    key="go-up"
                    className={listStyles.fileRow}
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
                    style={{ fontWeight: "bold" }}
                >
                    <div className={listStyles.fileName}>
                        <ArrowBendLeftUpIcon className={listStyles.upIcon} />
                        <span>..</span>
                    </div>
                    <div className={listStyles.fileExt}></div>
                    <div className={listStyles.fileSize}></div>
                    <div className={listStyles.fileOwner}></div>
                    <div className={listStyles.filePermissions}></div>
                    <div className={listStyles.fileCreated}></div>
                    <div className={listStyles.fileModified}></div>
                </div>
            );
        }

        // Empty state row — shown right after GoUp (or at top if isRoot)
        if (isEmpty && index === (hasGoUp ? 1 : 0)) {
            return (
                <div key="empty" className={baseStyles.emptyState}>
                    Folder is empty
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
                displayMode="list"
                isScrolling={isScrolling}
                onSelect={(e) => { onSelect(e, entry.path); }}
                onOpen={() => { onOpen(entry); }}
                onContextMenu={(e) => { onContextMenu(e, entry); }}
                onAuxClick={(e) => { onAuxClick(e, entry); }}
                onRename={onRename}
            />
        );
    }, [entries, selectedPaths, editingPath, isRoot, isEmpty, hasGoUp, onSelect, onOpen, onGoUp, onContextMenu, onAuxClick, onRename, isScrolling, panelId, setActivePanel]);

    return (
        <Virtuoso
            className={listStyles.fileList}
            style={{ height: "100%" }}
            totalCount={totalCount}
            isScrolling={setIsScrolling}
            itemContent={renderRow}
            increaseViewportBy={300}
            components={{
                Header: () => <div style={{ height: "16px" }} />,
                Footer: () => <div style={{ height: "16px" }} />,
                List: React.forwardRef<HTMLDivElement, { style?: React.CSSProperties; children?: React.ReactNode }>(({ style, children }, ref) => (
                    <div ref={ref} style={style} className={listStyles.fileListContent}>
                        {children}
                    </div>
                )),
            }}
        />
    );
};
