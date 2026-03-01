import { useCallback } from "react";
import { useAppStore, DirectoryEntry } from "../../../../store/useAppStore";
import { setClipboard, pasteClipboard, deleteFile } from "../../../../ipc/commands";
import { confirm } from "@tauri-apps/plugin-dialog";

export const useFileSystemOperations = (panelId: "left" | "right") => {
    const {
        leftPanel,
        rightPanel,
        clipboardAvailable,
        clipboardSourceDir,
        setClipboardAvailable,
        setClipboardSourceDir,
        setEditingPath,
        addToast
    } = useAppStore();

    const panel = panelId === "left" ? leftPanel : rightPanel;

    const handleCopy = useCallback(async (paths?: string[]) => {
        if (panel.path.startsWith("vfs://collection/")) return;
        const targetPaths = paths ?? panel.selected;
        if (targetPaths.length === 0) return;

        try {
            await setClipboard(targetPaths, "copy");
            setClipboardAvailable(true);
            setClipboardSourceDir(panel.path);
            addToast(`Copied ${targetPaths.length} item(s)`, "success");
        } catch (err) {
            console.error("Copy failed:", err);
            addToast(`Copy failed: ${err}`, "error");
        }
    }, [panel.selected, panel.path, setClipboardAvailable, setClipboardSourceDir, addToast]);

    const handleCut = useCallback(async (paths?: string[]) => {
        if (panel.path.startsWith("vfs://collection/")) return;
        const targetPaths = paths ?? panel.selected;
        if (targetPaths.length === 0) return;

        try {
            await setClipboard(targetPaths, "cut");
            setClipboardAvailable(true);
            setClipboardSourceDir(panel.path);
            addToast(`Cut ${targetPaths.length} item(s)`, "success");
        } catch (err) {
            console.error("Cut failed:", err);
            addToast(`Cut failed: ${err}`, "error");
        }
    }, [panel.selected, panel.path, setClipboardAvailable, setClipboardSourceDir, addToast]);

    const handlePaste = useCallback(async () => {
        if (panel.path.startsWith("vfs://collection/")) return;
        if (!panel.path || !clipboardAvailable) return;
        try {
            await pasteClipboard(panel.path);
            setClipboardAvailable(false);
            addToast("Pasted items", "success");
        } catch (err) {
            console.error("Paste failed:", err);
            addToast(`Paste failed: ${err}`, "error");
        }
    }, [panel.path, clipboardAvailable, setClipboardAvailable, addToast]);

    const handleRename = useCallback((path?: string) => {
        if (panel.path.startsWith("vfs://collection/")) return;
        const targetPath = path ?? (panel.selected.length === 1 ? panel.selected[0] : null);
        if (targetPath) {
            setEditingPath(panelId, targetPath);
        }
    }, [panelId, panel.selected, setEditingPath]);

    const handleDelete = useCallback(async (paths?: string[]) => {
        if (panel.path.startsWith("vfs://collection/")) return;
        const targetPaths = paths ?? panel.selected;
        if (targetPaths.length === 0) return;

        const isConfirmed = await confirm(`Are you sure you want to move ${targetPaths.length} item(s) to trash?`, {
            title: "Confirm Delete",
            kind: "warning",
        });
        if (!isConfirmed) return;

        let successCount = 0;
        for (const path of targetPaths) {
            try {
                await deleteFile(path);
                successCount++;
            } catch (err) {
                console.error("Delete failed:", err);
                addToast(`Failed to delete "${path.split(/[\\\/]/).pop()}": ${err}`, "error");
            }
        }

        if (successCount > 0) {
            if (successCount === 1 && targetPaths.length === 1) {
                addToast(`Moved "${targetPaths[0].split(/[\\\/]/).pop()}" to trash`, "success");
            } else {
                addToast(`Moved ${successCount} item(s) to trash`, "success");
            }
        }
    }, [panel.selected, addToast]);

    const hasRestrictedSelected = panel.selected.some((path) => {
        const entry = panel.entries.find((e) => e.path === path);
        return entry?.restricted;
    });

    const canPaste =
        clipboardAvailable &&
        panel.path !== "" &&
        panel.path !== clipboardSourceDir;

    return {
        panel,
        handleCopy,
        handleCut,
        handlePaste,
        handleRename,
        handleDelete,
        hasRestrictedSelected,
        canPaste
    };
};
