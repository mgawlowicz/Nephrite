import { CommandContext, MenuItem } from "../../../commands/types";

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

    const isMulti = context.selection.length > 1;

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

    return [
        ...openActions,
        { type: "separator", id: "sep-1" },
        ...baseActions,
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
