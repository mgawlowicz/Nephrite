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
    const sequenceRef = useRef<Record<string, number>>({});
    const chunkBufferRef = useRef<Record<string, { seq: number; items: DirectoryEntry[] }>>({});

    // We only react to path and sort metadata changes in the store
    const { path, sortKey, sortDir, sortGrouped, loading, _lastSequenceId } = useAppStore(
        useShallow((state) => {
            const panel = state.panels[panelId];
            return {
                path: panel?.path || "",
                sortKey: panel?.sortKey || "type",
                sortDir: panel?.sortDir || "asc",
                sortGrouped: panel?.sortGrouped ?? true,
                loading: panel?.loading ?? false,
                _lastSequenceId: panel?.lastSequenceId || 0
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
            listen<{ panel_id: string, path: string, chunk: DirectoryEntry[], sequence_id: number, is_first: boolean, is_last: boolean }>("DirectoryChunk", (event) => {
                const { panel_id, path: eventPath, chunk, sequence_id, is_first, is_last } = event.payload;
                if (panel_id !== panelId) return;

                const currentSeq = sequenceRef.current[eventPath] || 0;
                if (sequence_id < currentSeq) return;

                sequenceRef.current[eventPath] = sequence_id;

                let buf = chunkBufferRef.current[eventPath];
                if (!buf || is_first || sequence_id > buf.seq) {
                    buf = { seq: sequence_id, items: [...chunk] };
                    chunkBufferRef.current[eventPath] = buf;
                } else {
                    buf.items.push(...chunk);
                }

                if (is_first || is_last) {
                    queryClient.setQueryData<DirectoryEntry[]>(['entries', eventPath], [...buf.items]);
                }

                if (is_last) {
                    Reflect.deleteProperty(chunkBufferRef.current, eventPath);
                }
            })
        ];

        return () => {
            unlistenProms.forEach((p) => { void p.then((fn) => { fn(); }); });
        };
    }, [panelId, queryClient]);

    const query = useQuery({
        queryKey: ['entries', path],
        queryFn: () => listDirectory(path),
        enabled: !!path && !loading,
        staleTime: 1000 * 30,
        refetchOnWindowFocus: false,
        refetchOnMount: false,
    });

    const sortedEntries = useMemo(() => {
        if (!query.data) return [];
        const entries = [...query.data];
        
        entries.sort((a, b) => {
            if (sortGrouped) {
                if (a.is_dir && !b.is_dir) return -1;
                if (!a.is_dir && b.is_dir) return 1;
            }

            const comparison = (() => {
                switch (sortKey) {
                    case "name":
                        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
                    case "size":
                        return a.size - b.size;
                    case "modified":
                        return a.modified - b.modified;
                    case "created":
                        return (a.created || 0) - (b.created || 0);
                    case "owner":
                        return (a.owner || "").localeCompare(b.owner || "");
                    case "permissions":
                        return (a.permissions || "").localeCompare(b.permissions || "");
                    case "type":
                    default: {
                        const extCmp = (a.ext || "").localeCompare(b.ext || "");
                        if (extCmp !== 0) return extCmp;
                        return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
                    }
                }
            })();

            return sortDir === "asc" ? comparison : -comparison;
        });

        return entries;
    }, [query.data, sortKey, sortDir, sortGrouped]);

    return {
        ...query,
        entries: sortedEntries
    };
};
