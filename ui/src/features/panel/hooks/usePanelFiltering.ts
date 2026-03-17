import { useMemo, useEffect } from "react";
import { DirectoryEntry } from "../../../ipc/types";
import { PanelState } from "../../../store/types";

export const usePanelFiltering = (
    panelId: string,
    panel: PanelState | null,
    setIsFilterActive: (panelId: string, active: boolean) => void,
    setFilter: (panelId: string, query: string) => void,
    setFilterType: (panelId: string, type: string | null) => void
) => {
    // Reset filter on navigation
    useEffect(() => {
        if (!panel) return;
        if (panel.filterType !== null) setFilterType(panelId, null);
        if (panel.filterQuery !== "") setFilter(panelId, "");
        if (panel.isFilterActive !== false) setIsFilterActive(panelId, false);
    }, [panel?.path, panelId]);

    const filteredEntries = useMemo(() => {
        if (!panel) return [];
        let result = panel.entries;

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

        return result;
    }, [panel?.entries, panel?.filterType]);

    const uniqueExtensions = useMemo(() => {
        if (!panel) return [];
        const exts = new Set<string>();
        panel.entries.forEach(e => {
            if (!e.is_dir) {
                const parts = e.name.split('.');
                if (parts.length > 1) {
                    exts.add('.' + parts.pop()?.toLowerCase());
                } else {
                    exts.add('(no ext)');
                }
            }
        });
        return Array.from(exts).sort();
    }, [panel?.entries]);

    return { filteredEntries, uniqueExtensions };
};
