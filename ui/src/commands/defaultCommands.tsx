import { registerCoreCommands } from "./groups/coreCommands";
import { registerFsCommands } from "./groups/fsCommands";
import { registerSysCommands } from "./groups/sysCommands";
import { registerUiCommands } from "./groups/uiCommands";

/**
 * Register all default commands across all groups.
 * Called once at app startup.
 */
export function registerDefaultCommands() {
    registerCoreCommands();
    registerFsCommands();
    registerSysCommands();
    registerUiCommands();
}
