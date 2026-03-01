
import { StateCreator } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { AppState, NavigationSlice, DirectoryEntry } from "../types";

export const createNavigationSlice: StateCreator<AppState, [], [], NavigationSlice> = (set) => ({
    disks: [],
    directoryTree: {},

    expandedPaths: {},
    thumbnailCache: {},

    setThumbnailCache: (path, thumb) => set((state) => ({
        thumbnailCache: { ...state.thumbnailCache, [path]: thumb }
    })),

    setDisks: (disks) => set({ disks }),


    loadDirectoryForTree: async (path: string) => {
        const entries = await invoke<DirectoryEntry[]>("list_directory", { path });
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
            const { expandedPaths, leftPanel, rightPanel, disks } = state;

            const getParent = (p: string): string => {
                if (!p) return "";
                const sep = p.includes("\\") ? "\\" : "/";
                const idx = p.lastIndexOf(sep);
                if (idx <= 0) return "";
                return p.slice(0, idx);
            };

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
            const activeLeft = leftPanel.path;
            const activeRight = rightPanel.path;

            const newExpanded: Record<string, boolean> = {};

            for (const [p, isExpanded] of Object.entries(expandedPaths)) {
                let next = isExpanded;

                if (isExpanded) {
                    const isClicked = p === clickedPath;

                    const onActiveBranch =
                        isOnActiveBranch(p, activeLeft) ||
                        isOnActiveBranch(p, activeRight);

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
