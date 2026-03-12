
import { StateCreator } from "zustand";
import { AppState, NavigationSlice } from "../types";
import type { DirectoryEntry } from "../../ipc/types";
import { listDirectory } from "../../ipc/commands";
import { getParent } from "../../utils/pathUtils";

export const createNavigationSlice: StateCreator<AppState, [], [], NavigationSlice> = (set) => ({
    disks: [],
    directoryTree: {},
    expandedPaths: {},
    thumbnailCache: {},
    thumbnailCacheOrder: [],

    setThumbnailCache: (path, thumb) => set((state) => {
        const MAX_CACHE_SIZE = 500;

        // If already cached, just update (no order change needed)
        if (state.thumbnailCache[path]) {
            return {
                thumbnailCache: { ...state.thumbnailCache, [path]: thumb }
            };
        }

        let newCache = { ...state.thumbnailCache, [path]: thumb };
        let newOrder = [...state.thumbnailCacheOrder, path];

        // Evict oldest entries if over limit
        if (newOrder.length > MAX_CACHE_SIZE) {
            const toEvict = newOrder.length - MAX_CACHE_SIZE;
            const evicted = newOrder.splice(0, toEvict);
            for (const key of evicted) {
                delete newCache[key];
            }
        }

        return {
            thumbnailCache: newCache,
            thumbnailCacheOrder: newOrder,
        };
    }),

    clearThumbnailCache: () => set({
        thumbnailCache: {},
        thumbnailCacheOrder: [],
    }),

    setDisks: (disks) => set((state) => {
        const oldDisks = state.disks;
        const newDisks = disks;

        // Find disks that were removed
        const removedDisks = oldDisks.filter(
            (oldD) => !newDisks.some((newD) => newD.mount_point === oldD.mount_point)
        );

        if (removedDisks.length === 0) {
            return { disks: newDisks };
        }

        const newPanels = { ...state.panels };
        let panelsChanged = false;

        for (const disk of removedDisks) {
            const mountPoint = disk.mount_point;
            
            for (const [panelId, panel] of Object.entries(newPanels)) {
                let tabsChanged = false;
                const newTabs = panel.tabs.map((tab) => {
                    if (tab.path === mountPoint || tab.path.startsWith(mountPoint + (mountPoint.endsWith('/') || mountPoint.endsWith('\\') ? '' : '/')) || 
                        tab.path.startsWith(mountPoint + (mountPoint.endsWith('/') || mountPoint.endsWith('\\') ? '' : '\\'))) {
                        tabsChanged = true;
                        return { ...tab, path: "", entries: [], selected: [] };
                    }
                    return tab;
                });

                if (tabsChanged) {
                    panelsChanged = true;
                    const activeTab = newTabs[panel.activeTabIndex];
                    newPanels[panelId] = {
                        ...panel,
                        tabs: newTabs,
                        path: activeTab.path,
                        entries: activeTab.entries,
                        selected: activeTab.selected
                    };
                }
            }
        }

        return { 
            disks: newDisks,
            ...(panelsChanged && { panels: newPanels })
        };
    }),

    loadDirectoryForTree: async (path: string) => {
        const entries = await listDirectory(path);
        set((state) => ({
            directoryTree: {
                ...state.directoryTree,
                [path]: entries,
            },
        }));
    },

    togglePathExpanded: (path: string) => {
        set((state) => ({
            expandedPaths: {
                ...state.expandedPaths,
                [path]: !state.expandedPaths[path],
            },
        }));
    },

    clearTreeForDisk: (mount: string) => {
        set((state) => {
            const newTree: Record<string, DirectoryEntry[]> = {};
            const newExpanded: Record<string, boolean> = {};

            for (const [p, entries] of Object.entries(state.directoryTree)) {
                if (!p.startsWith(mount)) newTree[p] = entries;
            }

            for (const [p, flag] of Object.entries(state.expandedPaths)) {
                if (!p.startsWith(mount)) newExpanded[p] = flag;
            }

            return {
                directoryTree: newTree,
                expandedPaths: newExpanded,
            };
        });
    },

    collapseOther: (clickedPath: string) => {
        set((state) => {
            const { expandedPaths, panels, disks } = state;

            const isOnActiveBranch = (nodePath: string, activePath: string | null) => {
                if (!activePath) return false;
                if (activePath === nodePath) return true;

                const sep = activePath.includes("\\") ? "\\" : "/";
                const normalizedNode =
                    nodePath.endsWith(sep) || nodePath === ""
                        ? nodePath
                        : nodePath + sep;

                return activePath.startsWith(normalizedNode);
            };

            const clickedParent = getParent(clickedPath);
            const activePaths = Object.values(panels).map(p => p.path);

            const newExpanded: Record<string, boolean> = {};

            for (const [p, isExpanded] of Object.entries(expandedPaths)) {
                let next = isExpanded;

                if (isExpanded) {
                    const isClicked = p === clickedPath;

                    const onActiveBranch = activePaths.some((activePath) =>
                        isOnActiveBranch(p, activePath)
                    );

                    const isRootDisk = disks.some((d) => d.mount_point === p);
                    const sameParent = getParent(p) === clickedParent;

                    if (onActiveBranch || isClicked || isRootDisk || !sameParent) {
                        next = isExpanded;
                    } else {
                        next = false;
                    }
                }

                newExpanded[p] = next;
            }

            return { expandedPaths: newExpanded };
        });
    },

    collapseBranch: (rootPath: string) =>
        set((state) => {
            const next = { ...state.expandedPaths };

            const sep = rootPath.includes("\\") ? "\\" : "/";
            const prefix = rootPath.endsWith(sep) ? rootPath : rootPath + sep;

            for (const p of Object.keys(next)) {
                if (p === rootPath || p.startsWith(prefix)) {
                    delete next[p];
                }
            }

            return { expandedPaths: next };
        }),
});
