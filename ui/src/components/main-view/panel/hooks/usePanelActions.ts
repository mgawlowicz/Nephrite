
import { useCallback } from "react";
import { invoke } from "@tauri-apps/api/core";
import { setPanelPath, handleOpenFileDefault } from "../../../../ipc/commands";
import { useAppStore, DirectoryEntry } from "../../../../store/useAppStore";

export const usePanelActions = (panelId: "left" | "right") => {
    const {
        leftPanel,
        rightPanel,
        setEditingPath,
        switchTab,
        addTab,
        addToast
    } = useAppStore();

    const panel = panelId === "left" ? leftPanel : rightPanel;

    const navigateTo = useCallback(async (path: string) => {
        // Navigate to Home/Dashboard
        if (!path) {
            useAppStore.getState().setPanel(panelId, { path: "", entries: [], selected: [], loading: false });
            return;
        }

        // Pre-check access before setting loading state and calling backend
        try {
            await invoke("list_directory", { path, sortKey: panel.sortKey, sortDir: panel.sortDir, sortGrouped: panel.sortGrouped });
        } catch (err) {
            console.error("Access check failed:", err);
            addToast(`Access denied: Cannot open "${path}".`, "warning");
            // Make sure loading flag is cleared in case it was set
            useAppStore.getState().setPanel(panelId, { loading: false });
            return;
        }

        try {
            await setPanelPath(panelId, path, panel.sortKey, panel.sortDir, panel.sortGrouped);
        } catch (err) {
            console.error("Navigation failed:", err);
            addToast(`Could not open "${path}": ${err}`, "error");
            useAppStore.getState().setPanel(panelId, { loading: false });
        }
    }, [panelId, addToast]);

    const switchTabAndNavigate = useCallback(async (index: number) => {
        const targetTab = panel.tabs[index];
        if (!targetTab) return;

        // Najpierw zmień kartę w UI
        switchTab(panelId, index);

        // Potem powiedz backendowi żeby zaczął ją obserwować (jeśli ma ścieżkę)
        if (targetTab.path) {
            try {
                await setPanelPath(panelId, targetTab.path, panel.sortKey, panel.sortDir, panel.sortGrouped);
            } catch (err) {
                console.error("Tab switch navigation failed:", err);
                addToast(`Could not open "${targetTab.path}": ${err}`, "error");
            }
        }
    }, [panelId, panel.tabs, switchTab, addToast]);

    const addTabAndNavigate = useCallback(async (path?: string, targetId: "left" | "right" = panelId) => {
        // If no explicit path, open a new Home/Dashboard tab
        if (!path) {
            addTab(targetId, "");
            return;
        }

        const targetPath = path;

        // Jeśli otwieramy konkretną ścieżkę (np. przez menu lub środkowy przycisk)
        // sprawdźmy najpierw czy mamy do niej dostęp
        try {
            const targetPanelObj = targetId === "left" ? leftPanel : rightPanel;
            await invoke("list_directory", { path: targetPath, sortKey: targetPanelObj.sortKey, sortDir: targetPanelObj.sortDir, sortGrouped: targetPanelObj.sortGrouped });
        } catch (err) {
            console.error("Access check failed for new tab:", err);
            addToast(`Access Denied: Could not open "${targetPath}". \n${err}`, "warning");
            return; // Przerywamy - karta nie zostanie utworzona
        }

        // Dodaj kartę w UI tylko jeśli test przeszedł
        addTab(targetId, targetPath);

        // Załaduj zawartość i uruchom watcher
        try {
            const targetPanelObj = targetId === "left" ? leftPanel : rightPanel;
            await setPanelPath(targetId, targetPath, targetPanelObj.sortKey, targetPanelObj.sortDir, targetPanelObj.sortGrouped);
        } catch (err) {
            console.error("New tab navigation failed:", err);
            addToast(`Could not open "${targetPath}": ${err}`, "error");
            useAppStore.getState().setPanel(targetId, { loading: false });
        }
    }, [panelId, panel.path, addTab, addToast]);

    const goUp = useCallback(async () => {
        if (!panel.path) return;
        try {
            const parent: string | null = await invoke("get_parent_path", { path: panel.path });
            if (parent) {
                await navigateTo(parent);
            }
        } catch (err) {
            console.error("Failed to go up:", err);
        }
    }, [panel.path, navigateTo]);

    const openEntry = useCallback(async (entry: DirectoryEntry | { path: string, is_dir: boolean }) => {
        if (entry.is_dir) {
            await navigateTo(entry.path);
        } else {
            await handleOpenFileDefault(entry.path);
        }
    }, [navigateTo]);

    const rename = useCallback(async (oldPath: string, newName: string) => {
        const trimmedName = newName.trim();
        if (!trimmedName) {
            setEditingPath(panelId, null);
            return;
        }
        try {
            await invoke("rename_file", { oldPath, newName: trimmedName });
            setEditingPath(panelId, null);
        } catch (err) {
            console.error("Rename failed:", err);
            addToast(`Rename failed: ${err}`, "error");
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
