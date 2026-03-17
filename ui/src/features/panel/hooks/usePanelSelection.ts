
import { useCallback } from "react";
import { useAppStore } from "../../../store/useAppStore";

export const usePanelSelection = (panelId: string, sortedPaths: string[]) => {
    const {
        selectSingle,
        toggleSelect,
        selectRange,
        setMultiSelectMode,
        setActivePanel
    } = useAppStore();

    const handleSelect = useCallback((
        event: React.MouseEvent,
        entryPath: string,
        lastClicked: string | null,
        setLastClicked: (path: string | null) => void
    ) => {
        event.stopPropagation();
        setActivePanel(panelId);

        if (event.shiftKey && lastClicked) {
            selectRange(panelId, lastClicked, entryPath, sortedPaths);
            setMultiSelectMode(false);
            return;
        }

        if (event.ctrlKey) {
            toggleSelect(panelId, entryPath);
            setLastClicked(entryPath);
            return;
        }

        selectSingle(panelId, entryPath);
        setMultiSelectMode(false);
        setLastClicked(entryPath);
    }, [panelId, sortedPaths, selectRange, toggleSelect, selectSingle, setMultiSelectMode]);

    return { handleSelect };
};
