import { CommandContext, MenuItem } from "../../commands/types";
import { setPanelPath } from "../../ipc/commands";
import { AddCollectionItemInput } from "../../ipc/types";
import { useAppStore } from "../../store/useAppStore";
import { getErrorMessage } from "../../utils/errorUtils";

export function buildPanelContextMenu(context: CommandContext): MenuItem[] {
    if (!context.target) {
        // Empty space menu
        return [
            { type: "action", id: "newFolder", commandId: "fs.newFolder" },
            { type: "action", id: "newFile", commandId: "fs.newFile" },
            { type: "separator", id: "sep-empty-1" },
            { type: "action", id: "pasteEmpty", commandId: "fs.paste" },
            { type: "separator", id: "sep-empty-2" },
            { type: "action", id: "selectAll", commandId: "ui.selectAll" },
            { type: "separator", id: "sep-empty-3" },
            { type: "action", id: "terminalEmpty", commandId: "sys.terminal" },
            { type: "separator", id: "sep-empty-4" },
            { type: "action", id: "propertiesEmpty", commandId: "ui.properties" }
        ];
    }

    const baseActions: MenuItem[] = [
        { type: "action", id: "cut", commandId: "fs.cut" },
        { type: "action", id: "copy", commandId: "fs.copy" },
        { type: "action", id: "paste", commandId: "fs.paste" },
        { type: "action", id: "rename", commandId: "fs.rename" },
        { type: "action", id: "delete", commandId: "fs.delete" },
    ];

    const submenuItems: MenuItem[] = [];

    if (context.target.is_dir) {
        submenuItems.push(
            { type: "action", id: "revealExplorer", commandId: "sys.reveal" },
            { type: "action", id: "terminalHere", commandId: "sys.terminal" }
        );
    } else {
        submenuItems.push(
            { type: "action", id: "revealExplorer", commandId: "sys.reveal" }
        );
    }

    submenuItems.push(
        { type: "separator", id: "sep-sub-1" },
        { type: "action", id: "copyPath", commandId: "sys.copyPath" },
        { type: "action", id: "archive", commandId: "sys.archive" }
    );

    const openActions: MenuItem[] = context.target.is_dir ? [
        { type: "action", id: "open", commandId: "core.open" },
        { type: "action", id: "openNewTab", commandId: "core.openInNewTab" },
        { type: "action", id: "openOther", commandId: "core.openInOtherPanel" },
    ] : [
        { type: "action", id: "open", commandId: "core.open" },
        { type: "action", id: "openWith", commandId: "core.openWith" },
    ];

    const state = useAppStore.getState();
    const panel = state.panels[context.panelId];
    const panelPath = panel.path;
    const collectionActions: MenuItem[] = [];

    if (panelPath.startsWith("vfs://collection/")) {
        const collectionId = panelPath.replace("vfs://collection/", "").replace(/\/+$/, "");
        collectionActions.push(
            { type: "separator", id: "sep-col-remove" },
            {
                type: "custom_action",
                id: "removeFromCollection",
                label: "Remove from Collection",
                onClick: (ctx) => {
                    const store = useAppStore.getState();
                    const activePanel = store.panels[ctx.panelId];
                    const uris = ctx.selection.length > 0
                        ? ctx.selection
                        : (ctx.target ? [ctx.target.path] : []);
                    if (uris.length === 0) return;

                    void (async () => {
                        try {
                            for (const uri of uris) {
                                await store.removeItemFromCollection(collectionId, uri);
                            }
                            store.addToast(
                                uris.length > 1
                                    ? `Removed ${uris.length.toString()} items from collection`
                                    : "Removed from collection",
                                "success"
                            );
                            await setPanelPath(
                                ctx.panelId,
                                activePanel.path,
                                activePanel.sortKey,
                                activePanel.sortDir,
                                activePanel.sortGrouped
                            );
                        } catch (err: unknown) {
                            store.addToast(`Failed to remove from collection: ${getErrorMessage(err)}`, "error");
                        }
                    })();
                },
            }
        );
    } else if (state.collections.length > 0) {
        collectionActions.push(
            { type: "separator", id: "sep-col-add" },
            {
                type: "submenu",
                id: "addToCollection",
                label: "Add to Collection",
                items: (ctx) => useAppStore.getState().collections.map((col) => ({
                    type: "custom_action" as const,
                    id: `addToCol-${col.id}`,
                    label: col.label,
                    onClick: () => {
                        const store = useAppStore.getState();
                        const selectedPaths = ctx.selection.length > 0
                            ? ctx.selection
                            : (ctx.target ? [ctx.target.path] : []);
                        if (selectedPaths.length === 0) return;

                        const items: AddCollectionItemInput[] = selectedPaths.map((uri) => {
                            if (uri === ctx.target?.path) {
                                return {
                                    uri,
                                    cached_name: ctx.target.name,
                                    is_dir: ctx.target.is_dir,
                                    cached_size: ctx.target.size,
                                    cached_mtime: ctx.target.modified,
                                };
                            }
                            return { uri };
                        });

                        void (async () => {
                            try {
                                await store.addItemsToCollection(col.id, items);
                                store.addToast(`Added to "${col.label}"`, "success");
                            } catch (err: unknown) {
                                store.addToast(`Failed to add to collection: ${getErrorMessage(err)}`, "error");
                            }
                        })();
                    },
                })),
            }
        );
    }

    return [
        ...openActions,
        { type: "separator", id: "sep-1" },
        ...baseActions,
        ...collectionActions,
        { type: "separator", id: "sep-2" },
        {
            type: "submenu",
            id: "moreOptions",
            label: "More options...",
            items: submenuItems
        },
        { type: "separator", id: "sep-3" },
        { type: "action", id: "properties", commandId: "ui.properties" }
    ];
}
