import { useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { setPanelPath, handleOpenFileDefault } from "../../../ipc/commands";
import { getErrorMessage } from "../../../utils/errorUtils";
import { useAppStore } from "../../../store/useAppStore";
import type { DirectoryEntry } from "../../../ipc/types";
import { logger } from "../../../utils/logger";
import { validateFileName } from "../../../utils/validation";

export const usePanelActions = (panelId: string) => {
    const {
        panels,
        setEditingPath,
        switchTab,
        addTab,
        addToast
    } = useAppStore();

    const panel = panels[panelId];

    const navigateTo = useCallback(async (path: string) => {
        // Navigate to Home/Dashboard
        if (!path) {
            useAppStore.getState().setPanel(panelId, { path: "", entries: [], selected: [], loading: false });
            return;
        }

        // Set loading state before calling backend
        useAppStore.getState().setPanel(panelId, { loading: true });
        useAppStore.getState().logRecentActivity?.(path, true);

        try {
            await setPanelPath(panelId, path, panel?.sortKey || "type", panel?.sortDir || "asc", panel?.sortGrouped ?? true);
        } catch (err: unknown) {
            logger.error("Navigation failed:", err);
            addToast(`Access denied: Cannot open "${path}". ${getErrorMessage(err)}`, "warning");
            useAppStore.getState().setPanel(panelId, { loading: false });
        }
    }, [panelId, addToast, panel]);

    const switchTabAndNavigate = useCallback(async (index: number) => {
        if (!panel) return;
        const targetTab = panel.tabs[index];
        if (!targetTab) return;

        switchTab(panelId, index);

        if (targetTab.path) {
            useAppStore.getState().setPanel(panelId, { loading: true });
            try {
                await setPanelPath(panelId, targetTab.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
            } catch (err: unknown) {
                logger.error("Tab switch navigation failed:", err);
                addToast(`Could not open "${targetTab.path}": ${getErrorMessage(err)}`, "error");
                useAppStore.getState().setPanel(panelId, { loading: false });
            }
        }
    }, [panelId, panel, switchTab, addToast]);

    const addTabAndNavigate = useCallback(async (path?: string, targetId: string = panelId) => {
        if (!path) {
            addTab(targetId, "");
            return;
        }

        // Add tab first, then navigate
        addTab(targetId, path);
        useAppStore.getState().setPanel(targetId, { loading: true });

        try {
            const targetPanelObj = useAppStore.getState().panels[targetId];
            await setPanelPath(targetId, path, targetPanelObj?.sortKey || "type", targetPanelObj?.sortDir || "asc", targetPanelObj?.sortGrouped ?? true);
        } catch (err: unknown) {
            logger.error("New tab navigation failed:", err);
            addToast(`Access Denied: Could not open "${path}". \n${err}`, "warning");
            useAppStore.getState().setPanel(targetId, { loading: false });
        }
    }, [panelId, addTab, addToast]);

    const goUp = useCallback(async () => {
        if (!panel?.path) return;
        try {
            const parent: string | null = await invoke("get_parent_path", { path: panel.path });
            if (parent) {
                await navigateTo(parent);
            }
        } catch (err: unknown) {
            logger.error("Failed to go up:", err);
            addToast(`Failed to navigate up: ${getErrorMessage(err)}`, "error");
        }
    }, [panel?.path, navigateTo, addToast]);

    const openEntry = useCallback(async (entry: DirectoryEntry | { path: string, is_dir: boolean }) => {
        if (entry.is_dir) {
            await navigateTo(entry.path);
        } else {
            useAppStore.getState().logRecentActivity?.(entry.path, false);
            await handleOpenFileDefault(entry.path);
        }
    }, [navigateTo]);

    const rename = useCallback(async (oldPath: string, newName: string) => {
        const trimmedName = newName.trim();
        if (!trimmedName) {
            setEditingPath(panelId, null);
            return;
        }
        const val = validateFileName(trimmedName);
        if (!val.isValid) {
            addToast(val.error || "Invalid name", "error");
            setEditingPath(panelId, null);
            return;
        }

        try {
            await invoke("rename_file", { oldPath, newName: trimmedName });
            setEditingPath(panelId, null);
        } catch (err: unknown) {
            logger.error("Rename failed:", err);
            addToast(`Rename failed: ${getErrorMessage(err)}`, "error");
            setEditingPath(panelId, null);
        }
    }, [panelId, setEditingPath, addToast]);

    return {
        navigateTo,
        goUp,
        openEntry,
        rename,
        switchTabAndNavigate,
        addTabAndNavigate
    };
};
