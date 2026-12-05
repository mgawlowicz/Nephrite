import { useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { setPanelPath, handleOpenFileDefault } from "../../../ipc/commands";
import { getErrorMessage } from "../../../utils/errorUtils";
import { useAppStore } from "../../../store/useAppStore";
import type { DirectoryEntry } from "../../../ipc/types";
import { logger } from "../../../utils/logger";
import { validateFileName } from "../../../utils/validation";

export const usePanelActions = (panelId: string) => {
    const setEditingPath = useAppStore((s) => s.setEditingPath);
    const switchTab = useAppStore((s) => s.switchTab);
    const addTab = useAppStore((s) => s.addTab);
    const addToast = useAppStore((s) => s.addToast);

    const navigateTo = useCallback(async (path: string) => {
        const state = useAppStore.getState();
        const panel = state.panels[panelId];

        // Navigate to Home/Dashboard
        if (!path) {
            state.setPanel(panelId, { path: "", selected: [], loading: false });
            return;
        }

        // Set loading state before calling backend
        state.setPanel(panelId, { loading: true });
        void state.logRecentActivity?.(path, true);

        try {
            await setPanelPath(panelId, path, panel?.sortKey || "type", panel?.sortDir || "asc", panel?.sortGrouped ?? true);
        } catch (err: unknown) {
            logger.error("Navigation failed:", err);
            addToast(`Access denied: Cannot open "${path}". ${getErrorMessage(err)}`, "warning");
            state.setPanel(panelId, { loading: false });
        }
    }, [panelId, addToast]);

    const switchTabAndNavigate = useCallback(async (index: number) => {
        const state = useAppStore.getState();
        const panel = state.panels[panelId];
        if (!panel) return;
        const targetTab = panel.tabs[index];
        if (!targetTab) return;

        switchTab(panelId, index);

        if (targetTab.path) {
            state.setPanel(panelId, { loading: true });
            try {
                await setPanelPath(panelId, targetTab.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
            } catch (err: unknown) {
                logger.error("Tab switch navigation failed:", err);
                addToast(`Could not open "${targetTab.path}": ${getErrorMessage(err)}`, "error");
                state.setPanel(panelId, { loading: false });
            }
        }
    }, [panelId, switchTab, addToast]);

    const addTabAndNavigate = useCallback(async (path?: string, targetId: string = panelId) => {
        if (!path) {
            addTab(targetId, "");
            return;
        }

        // Add tab first, then navigate
        addTab(targetId, path);
        const stateBefore = useAppStore.getState();
        stateBefore.setPanel(targetId, { loading: true });

        try {
            const targetPanelObj = useAppStore.getState().panels[targetId];
            await setPanelPath(targetId, path, targetPanelObj?.sortKey || "type", targetPanelObj?.sortDir || "asc", targetPanelObj?.sortGrouped ?? true);
        } catch (err: unknown) {
            logger.error("New tab navigation failed:", err);
            addToast(`Access Denied: Could not open "${path}". ${getErrorMessage(err)}`, "warning");
            useAppStore.getState().setPanel(targetId, { loading: false });
        }
    }, [addTab, addToast, panelId]);

    const goUp = useCallback(async () => {
        const panel = useAppStore.getState().panels[panelId];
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
    }, [panelId, navigateTo, addToast]);

    const openEntry = useCallback(async (entry: DirectoryEntry | { path: string, is_dir: boolean, offline?: boolean }) => {
        if (entry.offline) {
            addToast("Location is currently offline or unavailable", "warning");
            return;
        }
        if (entry.is_dir) {
            await navigateTo(entry.path);
        } else {
            void useAppStore.getState().logRecentActivity?.(entry.path, false);
            await handleOpenFileDefault(entry.path);
        }
    }, [navigateTo, addToast]);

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
