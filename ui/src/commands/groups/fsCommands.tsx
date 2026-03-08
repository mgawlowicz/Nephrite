import React from "react";
import { commandRegistry } from "../CommandRegistry";
import { getErrorMessage } from "../../utils/errorUtils";
import { useAppStore } from "../../store/useAppStore";
import { setClipboard, pasteClipboard, deleteFile, createFolder, createFile } from "../../ipc/commands";
import { confirm } from "@tauri-apps/plugin-dialog";

// Icons
import ScissorsIcon from "/assets/outlined-icons/scissors.svg?react";
import CopyIcon from "/assets/outlined-icons/copy.svg?react";
import PasteIcon from "/assets/outlined-icons/paste.svg?react";
import RenameIcon from "/assets/outlined-icons/rename.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";

export function registerFsCommands() {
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
            } catch (err: unknown) {
                state.addToast(`Cut failed: ${getErrorMessage(err)}`, "error");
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
            } catch (err: unknown) {
                state.addToast(`Copy failed: ${getErrorMessage(err)}`, "error");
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
            } catch (err: unknown) {
                state.addToast(`Paste failed: ${getErrorMessage(err)}`, "error");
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
                } catch (err: unknown) {
                    state.addToast(`Failed to delete "${path.split(/[/\\]/).pop()}": ${getErrorMessage(err)}`, "error");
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
            } catch (err: unknown) {
                state.addToast(getErrorMessage(err), "error");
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
            } catch (err: unknown) {
                state.addToast(getErrorMessage(err), "error");
            }
        }
    });
}
