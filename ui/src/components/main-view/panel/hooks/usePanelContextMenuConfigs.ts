
import { useCallback } from "react";
import { useAppStore, DirectoryEntry } from "../../../../store/useAppStore";
import { usePanelActions } from "./usePanelActions";
import { useFileSystemOperations } from "./useFileSystemOperations";
import { handleRevealInExplorer, handleOpenFileDefault, handleOpenWithDialog } from "../../../../ipc/commands";

export const usePanelContextMenuConfigs = (panelId: "left" | "right", closeContextMenu: () => void, setDetailsModal: (entry: DirectoryEntry) => void) => {
    const { openEntry, addTabAndNavigate } = usePanelActions(panelId);
    const { handleCopy, handleCut, handlePaste, handleRename, handleDelete, canPaste } = useFileSystemOperations(panelId);

    const folderContextMenuConfig = useCallback((entry: DirectoryEntry) => ({
        groups: [
            [
                { label: "Open", shortcut: "Enter", onClick: () => { openEntry(entry); closeContextMenu(); } },
                { label: "Open in New Tab", shortcut: "Ctrl + Enter", onClick: () => { addTabAndNavigate(entry.path); closeContextMenu(); } },
                { label: "Reveal in Explorer", shortcut: "Ctrl + Y", onClick: () => handleRevealInExplorer(entry.path) },
            ],
            [
                { label: "Cut", shortcut: "Ctrl + X", disabled: entry.restricted, onClick: () => { handleCut([entry.path]); closeContextMenu(); } },
                { label: "Copy", shortcut: "Ctrl + C", disabled: entry.restricted, onClick: () => { handleCopy([entry.path]); closeContextMenu(); } },
                { label: "Paste", shortcut: "Ctrl + V", disabled: !canPaste, onClick: () => { handlePaste(); closeContextMenu(); } },
                { label: "Rename", shortcut: "F2", disabled: entry.restricted, onClick: () => { handleRename(entry.path); closeContextMenu(); } },
                { label: "Delete", shortcut: "Del", disabled: entry.restricted, onClick: () => { handleDelete([entry.path]); closeContextMenu(); } },
            ]
        ],
        details: { label: "Details", shortcut: "Alt + Enter", onClick: () => { setDetailsModal(entry); closeContextMenu(); } }
    }), [openEntry, addTabAndNavigate, handleCut, handleCopy, handlePaste, handleRename, handleDelete, canPaste, closeContextMenu, setDetailsModal]);

    const fileContextMenuConfig = useCallback((entry: DirectoryEntry) => ({
        groups: [
            [
                { label: "Open", shortcut: "Enter", onClick: () => { handleOpenFileDefault(entry.path); closeContextMenu(); } },
                { label: "Open With...", onClick: () => { handleOpenWithDialog(entry.path); closeContextMenu(); } },
                { label: "Reveal in Explorer", shortcut: "Ctrl + Y", onClick: () => handleRevealInExplorer(entry.path) },
            ],
            [
                { label: "Cut", shortcut: "Ctrl + X", disabled: entry.restricted, onClick: () => { handleCut([entry.path]); closeContextMenu(); } },
                { label: "Copy", shortcut: "Ctrl + C", disabled: entry.restricted, onClick: () => { handleCopy([entry.path]); closeContextMenu(); } },
                { label: "Paste", shortcut: "Ctrl + V", disabled: !canPaste, onClick: () => { handlePaste(); closeContextMenu(); } },
                { label: "Rename", shortcut: "F2", disabled: entry.restricted, onClick: () => { handleRename(entry.path); closeContextMenu(); } },
                { label: "Delete", shortcut: "Del", disabled: entry.restricted, onClick: () => { handleDelete([entry.path]); closeContextMenu(); } },
            ]
        ],
        details: { label: "Details", shortcut: "Alt + Enter", onClick: () => { setDetailsModal(entry); closeContextMenu(); } }
    }), [handleCut, handleCopy, handlePaste, handleRename, handleDelete, canPaste, closeContextMenu, setDetailsModal]);

    return {
        folderContextMenuConfig,
        fileContextMenuConfig
    };
};
