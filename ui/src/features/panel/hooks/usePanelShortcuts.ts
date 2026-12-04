import { useEffect } from "react";
import { commandRegistry } from "../../../commands/CommandRegistry";
import { CommandContext } from "../../../commands/types";
import { PanelState } from "../../../store/types";
import { DirectoryEntry } from "../../../ipc/types";
import { useAppStore } from "../../../store/useAppStore";

export const usePanelShortcuts = (
    panelId: string,
    activePanel: string,
    panel: PanelState,
    entries: DirectoryEntry[]
) => {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Reaguj tylko jeśli ten panel jest aktywny
            if (activePanel !== panelId) return;
            if (useAppStore.getState().quickLookEntry) return;

            const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
            if (isInput) return;

            const target = panel.selected.length === 1
                ? entries.find(entry => entry.path === panel.selected[0]) ?? null
                : null;

            const context: CommandContext = {
                panelId,
                target,
                selection: panel.selected,
            };

            if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "n") {
                e.preventDefault();
                commandRegistry.execute("fs.newFolder", context);
            } else if (e.ctrlKey && e.key.toLowerCase() === "a") {
                e.preventDefault();
                const allPaths = entries.map(entry => entry.path);
                commandRegistry.execute("ui.selectAll", { ...context, selection: allPaths });
            } else if (e.ctrlKey && e.key.toLowerCase() === "c") {
                e.preventDefault();
                commandRegistry.execute("fs.copy", context);
            } else if (e.ctrlKey && e.key.toLowerCase() === "x") {
                e.preventDefault();
                commandRegistry.execute("fs.cut", context);
            } else if (e.ctrlKey && e.key.toLowerCase() === "v") {
                e.preventDefault();
                commandRegistry.execute("fs.paste", context);
            } else if (e.ctrlKey && (e.key === ">" || e.key === ".")) {
                e.preventDefault();
                if (panel.selected.length === 1) {
                    commandRegistry.execute("core.openInOtherPanel", context);
                }
            } else if (e.ctrlKey && e.key === "ArrowRight") {
                e.preventDefault();
                commandRegistry.execute("ui.navigateRight", context);
            } else if (e.ctrlKey && e.key === "ArrowLeft") {
                e.preventDefault();
                commandRegistry.execute("ui.navigateLeft", context);
            } else if (e.ctrlKey && (e.key === "?" || e.key === "/")) {
                e.preventDefault();
                commandRegistry.execute("ui.splitPanel", context);
            } else if (e.ctrlKey && e.key.toLowerCase() === "q") {
                e.preventDefault();
                commandRegistry.execute("ui.toggleQuickView", context);
            } else if (e.key === " " && !e.ctrlKey && !e.altKey && !e.metaKey) {
                e.preventDefault();
                commandRegistry.execute("core.quickLook", context);
            } else if (e.key === "Delete") {
                e.preventDefault();
                commandRegistry.execute("fs.delete", context);
            } else if (e.key === "F2") {
                e.preventDefault();
                commandRegistry.execute("fs.rename", context);
            } else if (e.altKey && e.key === "Enter") {
                e.preventDefault();
                commandRegistry.execute("ui.properties", context);
            } else if (e.key === "Enter" && panel.selected.length === 1 && !e.altKey) {
                e.preventDefault();
                commandRegistry.execute("core.open", context);
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => { window.removeEventListener("keydown", handleKeyDown); };
    }, [panelId, activePanel, panel, entries]);
};
