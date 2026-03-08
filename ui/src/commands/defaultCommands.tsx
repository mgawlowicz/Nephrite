import { commandRegistry } from "./CommandRegistry";
import { useAppStore, DirectoryEntry } from "../store/useAppStore";
import { invoke } from "@tauri-apps/api/core";
import {
    setClipboard,
    pasteClipboard,
    deleteFile,
    handleOpenFileDefault,
    handleOpenWithDialog,
    handleRevealInExplorer,
    openTerminal,
    createFolder,
    createFile,
    setPanelPath
} from "../ipc/commands";
import { confirm } from "@tauri-apps/plugin-dialog";
import React from "react";

// Icons 
import ScissorsIcon from "/assets/outlined-icons/scissors.svg?react";
import CopyIcon from "/assets/outlined-icons/copy.svg?react";
import PasteIcon from "/assets/outlined-icons/paste.svg?react";
import RenameIcon from "/assets/outlined-icons/rename.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";

export function registerDefaultCommands() {
    // === Core Open Actions ===
    commandRegistry.register({
        id: "core.open",
        label: "Open",
        shortcut: "Enter",
        isVisible: (ctx) => ctx.target !== null,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            if (ctx.target.is_dir) {
                // Navigate into folder
                const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
                try {
                    await invoke("list_directory", { path: ctx.target.path, sortKey: panel.sortKey, sortDir: panel.sortDir, sortGrouped: panel.sortGrouped });
                    await setPanelPath(ctx.panelId, ctx.target.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
                } catch (err) {
                    state.addToast(`Access denied: ${err}`, "warning");
                    state.setPanel(ctx.panelId, { loading: false });
                }
            } else {
                await handleOpenFileDefault(ctx.target.path);
            }
        }
    });

    commandRegistry.register({
        id: "core.openWith",
        label: "Open With...",
        isVisible: (ctx) => ctx.target !== null && !ctx.target.is_dir,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            if (ctx.target) await handleOpenWithDialog(ctx.target.path);
        }
    });

    commandRegistry.register({
        id: "core.openInNewTab",
        label: "Open in New Tab",
        shortcut: "Middle Click",
        isVisible: (ctx) => ctx.target !== null && ctx.target.is_dir,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            const targetId = ctx.panelId;
            const targetPanelObj = targetId === "left" ? state.leftPanel : state.rightPanel;

            try {
                await invoke("list_directory", { path: ctx.target.path, sortKey: targetPanelObj.sortKey, sortDir: targetPanelObj.sortDir, sortGrouped: targetPanelObj.sortGrouped });
                state.addTab(targetId, ctx.target.path);
                await setPanelPath(targetId, ctx.target.path, targetPanelObj.sortKey, targetPanelObj.sortDir, targetPanelObj.sortGrouped);
            } catch (err) {
                state.addToast(`Access Denied: Could not open "${ctx.target.path}". \n${err}`, "warning");
            }
        }
    });

    commandRegistry.register({
        id: "core.openInOtherPanel",
        label: "Open in Other Panel",
        shortcut: "Ctrl + >",
        isVisible: (ctx) => ctx.target !== null && ctx.target.is_dir,
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (!ctx.target) return;
            const targetId = ctx.panelId === "left" ? "right" : "left";
            const targetPanelObj = targetId === "left" ? state.leftPanel : state.rightPanel;

            try {
                await invoke("list_directory", { path: ctx.target.path, sortKey: targetPanelObj.sortKey, sortDir: targetPanelObj.sortDir, sortGrouped: targetPanelObj.sortGrouped });
                state.addTab(targetId, ctx.target.path);
                await setPanelPath(targetId, ctx.target.path, targetPanelObj.sortKey, targetPanelObj.sortDir, targetPanelObj.sortGrouped);
            } catch (err) {
                state.addToast(`Access Denied: Could not open "${ctx.target.path}". \n${err}`, "warning");
            }
        }
    });

    // === File System Operations ===
    commandRegistry.register({
        id: "fs.cut",
        label: "Cut",
        shortcut: "Ctrl + X",
        icon: <ScissorsIcon className="fillIcon" />,
        isVisible: (ctx) => ctx.target !== null,
        isEnabled: (ctx) => !ctx.target?.restricted,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (panel.path.startsWith("vfs://collection/") || ctx.selection.length === 0) return;
            try {
                await setClipboard(ctx.selection, "cut");
                state.setClipboardAvailable(true);
                state.setClipboardSourceDir(panel.path);
                state.addToast(`Cut ${ctx.selection.length} item(s)`, "success");
            } catch (err) {
                state.addToast(`Cut failed: ${err}`, "error");
            }
        }
    });

    commandRegistry.register({
        id: "fs.copy",
        label: "Copy",
        shortcut: "Ctrl + C",
        icon: <CopyIcon className="strokeIcon" />,
        isVisible: (ctx) => ctx.target !== null,
        isEnabled: (ctx) => !ctx.target?.restricted,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (panel.path.startsWith("vfs://collection/") || ctx.selection.length === 0) return;
            try {
                await setClipboard(ctx.selection, "copy");
                state.setClipboardAvailable(true);
                state.setClipboardSourceDir(panel.path);
                state.addToast(`Copied ${ctx.selection.length} item(s)`, "success");
            } catch (err) {
                state.addToast(`Copy failed: ${err}`, "error");
            }
        }
    });

    commandRegistry.register({
        id: "fs.paste",
        label: "Paste",
        shortcut: "Ctrl + V",
        icon: <PasteIcon className="pasteIcon" />,
        isEnabled: (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            return state.clipboardAvailable && panel.path !== "" && panel.path !== state.clipboardSourceDir;
        },
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (panel.path.startsWith("vfs://collection/")) return;
            try {
                await pasteClipboard(panel.path);
                state.setClipboardAvailable(false);
                state.addToast("Pasted items", "success");
            } catch (err) {
                state.addToast(`Paste failed: ${err}`, "error");
            }
        }
    });

    commandRegistry.register({
        id: "fs.rename",
        label: "Rename",
        shortcut: "F2",
        icon: <RenameIcon className="strokeIcon" />,
        isVisible: (ctx) => ctx.target !== null,
        isEnabled: (ctx) => ctx.selection.length <= 1 && !ctx.target?.restricted,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (panel.path.startsWith("vfs://collection/")) return;
            if (ctx.target) {
                state.setEditingPath(ctx.panelId, ctx.target.path);
            }
        }
    });

    commandRegistry.register({
        id: "fs.delete",
        label: "Delete",
        shortcut: "Del",
        icon: <TrashIcon className="fillIcon" />,
        isVisible: (ctx) => ctx.target !== null,
        isEnabled: (ctx) => !ctx.target?.restricted,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (panel.path.startsWith("vfs://collection/") || ctx.selection.length === 0) return;

            const isConfirmed = await confirm(`Are you sure you want to move ${ctx.selection.length} item(s) to trash?`, {
                title: "Confirm Delete",
                kind: "warning",
            });
            if (!isConfirmed) return;

            let successCount = 0;
            for (const path of ctx.selection) {
                try {
                    await deleteFile(path);
                    successCount++;
                } catch (err) {
                    state.addToast(`Failed to delete "${path.split(/[\\\/]/).pop()}": ${err}`, "error");
                }
            }
            if (successCount > 0) {
                state.addToast(`Moved ${successCount} item(s) to trash`, "success");
            }
        }
    });

    commandRegistry.register({
        id: "fs.newFolder",
        label: "New Folder",
        shortcut: "Ctrl+Shift+N",
        isVisible: (ctx) => ctx.target === null,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (!panel.path) return;
            const separator = panel.path.endsWith("\\") || panel.path.endsWith("/") ? "" : "/";
            const newFolderPath = `${panel.path}${separator}New Folder`;
            try {
                await createFolder(newFolderPath);
                state.setEditingPath(ctx.panelId, newFolderPath);
            } catch (err) {
                state.addToast(String(err), "error");
            }
        }
    });

    commandRegistry.register({
        id: "fs.newFile",
        label: "New File",
        isVisible: (ctx) => ctx.target === null,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
            if (!panel.path) return;
            const separator = panel.path.endsWith("\\") || panel.path.endsWith("/") ? "" : "/";
            const newFilePath = `${panel.path}${separator}New File.txt`;
            try {
                await createFile(newFilePath);
                state.setEditingPath(ctx.panelId, newFilePath);
            } catch (err) {
                state.addToast(String(err), "error");
            }
        }
    });


    // === System / Utilities ===
    commandRegistry.register({
        id: "sys.reveal",
        label: (ctx) => ctx.selection.length > 1 ? `Reveal ${ctx.selection.length} in Explorer` : (ctx.target === null ? "Open Here in Explorer" : "Reveal in Explorer"),
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const path = ctx.target ? ctx.target.path : useAppStore.getState()[ctx.panelId === "left" ? "leftPanel" : "rightPanel"].path;
            if (path) {
                await handleRevealInExplorer(path);
            }
        }
    });

    commandRegistry.register({
        id: "sys.terminal",
        label: "Open Terminal Here",
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const path = ctx.target ? ctx.target.path : useAppStore.getState()[ctx.panelId === "left" ? "leftPanel" : "rightPanel"].path;
            if (path) {
                await openTerminal(path);
            }
        }
    });

    commandRegistry.register({
        id: "sys.copyPath",
        label: (ctx) => ctx.selection.length > 1 ? "Copy Paths" : "Copy Path",
        isVisible: (ctx) => ctx.target !== null,
        execute: async (ctx) => {
            navigator.clipboard.writeText(ctx.selection.join("\n")).then(() => {
                const message = ctx.selection.length > 1 ? `${ctx.selection.length} paths copied to clipboard` : "Path copied to clipboard";
                useAppStore.getState().addToast(message, "success");
            }).catch(() => {
                useAppStore.getState().addToast("Failed to copy paths", "error");
            });
        }
    });

    commandRegistry.register({
        id: "sys.archive",
        label: "Archive / Compress...",
        isVisible: (ctx) => ctx.target !== null,
        execute: async (ctx) => {
            useAppStore.getState().addToast(`Archive ${ctx.selection.length} items (Placeholder)`, "info");
        }
    });

    commandRegistry.register({
        id: "ui.selectAll",
        label: "Select All",
        shortcut: "Ctrl + A",
        isVisible: (ctx) => ctx.target === null,
        execute: async (ctx) => {
            useAppStore.getState().selectAll(ctx.panelId);
        }
    });

    // === Properties ===
    commandRegistry.register({
        id: "ui.properties",
        label: "Properties",
        shortcut: "Alt + Enter",
        isEnabled: (ctx) => ctx.selection.length <= 1,
        execute: async (ctx) => {
            const state = useAppStore.getState();
            if (ctx.target) {
                state.setDetailsModal(ctx.target);
            } else {
                const panel = ctx.panelId === "left" ? state.leftPanel : state.rightPanel;
                state.setDetailsModal({
                    path: panel.path,
                    name: panel.path.split(/[/\\]/).filter(Boolean).pop() || "Root",
                    name_no_ext: panel.path.split(/[/\\]/).filter(Boolean).pop() || "Root",
                    ext: "",
                    is_dir: true,
                    size: 0,
                    formatted_size: "",
                    modified: Date.now() / 1000,
                    formatted_date: "",
                    is_system: false,
                    restricted: false,
                    has_subdirs: true,
                });
            }
        }
    });
}
