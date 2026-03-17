import { Tab, AppState, getOtherPanelId } from "../store/types";
import { useAppStore } from "../store/useAppStore";

export const getTabLabel = (tab: Tab, panelId: string, state: AppState): string => {
    const { connections, collections, panels } = state;

    if (tab.viewMode === "quick-view") {
        const otherPanelId = getOtherPanelId(state, panelId);
        const otherPanel = panels[otherPanelId];
        const previewPath = otherPanel?.selected[0];
        if (previewPath) {
            return previewPath.split(/[\\\/]/).pop() || "Quick View";
        }
        return "Quick View";
    }

    const path = tab.path;
    if (!path || path === "") return "Home";

    if (path.startsWith("ftp://")) {
        const pathWithoutScheme = path.slice(6);
        const segments = pathWithoutScheme.split("/").filter(Boolean);
        if (segments.length === 0) return "FTP";

        if (segments.length === 1) {
            const connId = segments[0];
            const conn = connections.find(c => c.id === connId);
            return conn ? `FTP: ${conn.label}` : `FTP: ${connId}`;
        }

        return segments[segments.length - 1];
    }

    if (path.startsWith("vfs://collection/")) {
        const id = path.slice(17);
        const col = collections.find(c => c.id === id);
        return col ? col.label : `Collection`;
    }

    const cleanPath = path.replace(/[\\\/]$/, "");
    const parts = cleanPath.split(/[\\\/]/);
    return parts[parts.length - 1] || path;
};
