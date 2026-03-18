import React, { useMemo, useEffect } from "react";
import { DirectoryEntry } from "../../../ipc/types";
import { PanelState } from "../../../store/types";

export const usePanelFiltering = (
    panelId: string,
    panel: PanelState | null,
    entries: DirectoryEntry[],
    setIsFilterActive: (panelId: string, active: boolean) => void,
    setFilter: (panelId: string, query: string) => void,
    setFilterType: (panelId: string, type: string | null) => void
) => {
    const lastPathRef = React.useRef<string | null>(null);

    // Reset filter on navigation
    useEffect(() => {
        if (!panel) return;
        if (panel.path === lastPathRef.current) return;
        lastPathRef.current = panel.path;

        if (panel.filterType !== null) setFilterType(panelId, null);
        if (panel.filterQuery !== "") setFilter(panelId, "");
        if (panel.isFilterActive) setIsFilterActive(panelId, false);
    }, [panel?.path, panelId, setFilterType, setFilter, setIsFilterActive]);

    const filteredEntries = useMemo(() => {
        if (!panel) return [];
        let result = entries;

        // Apply Type Filter
        if (panel.filterType) {
            if (panel.filterType === "folders") {
                result = result.filter((e) => e.is_dir);
            } else if (panel.filterType === "files") {
                result = result.filter((e) => !e.is_dir);
            } else {
                // Filter by extension (e.g. ".txt", "(no ext)")
                const ext = panel.filterType.toLowerCase();
                if (ext === "(no ext)") {
                    result = result.filter((e) => !e.is_dir && !e.name.includes("."));
                } else {
                    result = result.filter((e) => !e.is_dir && e.name.toLowerCase().endsWith(ext));
                }
            }
        }

        // Apply string search filter if active
        if (panel.filterQuery) {
            const q = panel.filterQuery.toLowerCase();
            result = result.filter(e => e.name.toLowerCase().includes(q));
        }

        return result;
    }, [entries, panel?.filterType, panel?.filterQuery, panel]);

    const uniqueExtensions = useMemo(() => {
        const exts = new Set<string>();
        entries.forEach(e => {
            const parts = e.name.split('.');
            if (parts.length > 1) {
                const ext = parts.pop();
                if (ext) {
                    exts.add('.' + ext.toLowerCase());
                }
            } else {
                exts.add('(no ext)');
            }
        });
        return Array.from(exts).sort();
    }, [entries]);

    return { filteredEntries, uniqueExtensions };
};
