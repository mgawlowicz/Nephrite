import { useQuery, useQueryClient } from '@tanstack/react-query';
import { listDirectory } from '../../../ipc/commands';
import { useAppStore } from '../../../store/useAppStore';
import { useShallow } from 'zustand/react/shallow';
import { DirectoryEntry } from '../../../ipc/types';
import { useMemo, useEffect, useRef } from 'react';
import { listen } from '@tauri-apps/api/event';

/**
 * Hook to fetch and sort directory entries for a specific panel.
 * Uses TanStack Query for caching and Zustand for the current path/sort state.
 * Listens to backend events for reactive updates (streaming chunks).
 */
export const usePanelEntries = (panelId: string) => {
    const queryClient = useQueryClient();
    const sequenceRef = useRef<{ [path: string]: number }>({});

    // We only react to path and sort metadata changes in the store
    const { path, sortKey, sortDir, sortGrouped, lastSequenceId } = useAppStore(
        useShallow((state) => {
            const panel = state.panels[panelId];
            return {
                path: panel?.path || "",
                sortKey: panel?.sortKey || "type",
                sortDir: panel?.sortDir || "asc",
                sortGrouped: panel?.sortGrouped ?? true,
                lastSequenceId: panel?.lastSequenceId || 0
            };
        })
    );

    // Subscription for streaming updates
    useEffect(() => {
        const unlistenProms = [
            listen<{ panel_id: string, path: string, entries: DirectoryEntry[], sequence_id: number }>("DirectoryChanged", (event) => {
                const { panel_id, path: eventPath, entries, sequence_id } = event.payload;
                if (panel_id !== panelId) return;

                const currentSeq = sequenceRef.current[eventPath] || 0;
                if (sequence_id < currentSeq) return;

                sequenceRef.current[eventPath] = sequence_id;
                queryClient.setQueryData(['entries', eventPath], entries);
            }),
            listen<{ panel_id: string, path: string, chunk: DirectoryEntry[], sequence_id: number, is_first: boolean }>("DirectoryChunk", (event) => {
                const { panel_id, path: eventPath, chunk, sequence_id, is_first } = event.payload;
                if (panel_id !== panelId) return;

                const currentSeq = sequenceRef.current[eventPath] || 0;
                if (sequence_id < currentSeq) return;

                sequenceRef.current[eventPath] = sequence_id;
                queryClient.setQueryData<DirectoryEntry[]>(['entries', eventPath], (old) => {
                    const base = (is_first || sequence_id > currentSeq) ? [] : (old || []);
                    return [...base, ...chunk];
                });
            })
        ];

        return () => {
            unlistenProms.forEach(async (p) => (await p)());
        };
    }, [panelId, queryClient]);

    const query = useQuery({
        queryKey: ['entries', path],
        queryFn: () => listDirectory(path),
        enabled: !!path,
        staleTime: 1000 * 60, 
    });

    const sortedEntries = useMemo(() => {
        if (!query.data) return [];
        const entries = [...query.data];
        
        entries.sort((a, b) => {
            if (sortGrouped) {
                if (a.is_dir && !b.is_dir) return -1;
                if (!a.is_dir && b.is_dir) return 1;
            }

            let comparison = 0;
            switch (sortKey) {
                case "name":
                    comparison = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
                    break;
                case "size":
                    comparison = a.size - b.size;
                    break;
                case "modified":
                    comparison = a.modified - b.modified;
                    break;
                case "created":
                    comparison = (a.created || 0) - (b.created || 0);
                    break;
                case "owner":
                    comparison = (a.owner || "").localeCompare(b.owner || "");
                    break;
                case "permissions":
                    comparison = (a.permissions || "").localeCompare(b.permissions || "");
                    break;
                case "type":
                default:
                    comparison = (a.ext || "").localeCompare(b.ext || "");
                    if (comparison === 0) {
                        comparison = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
                    }
                    break;
            }

            return sortDir === "asc" ? comparison : -comparison;
        });

        return entries;
    }, [query.data, sortKey, sortDir, sortGrouped]);

    return {
        ...query,
        entries: sortedEntries
    };
};
