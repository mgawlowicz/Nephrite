import { invoke } from "@tauri-apps/api/core";
import { useAppStore } from "../store/useAppStore";

interface SafeInvokeOptions {
    silent?: boolean;
    errorPrefix?: string;
}

/**
 * Standardized wrapper for Tauri invoke with built-in toast error handling.
 */
export async function safeInvoke<T>(
    cmd: string, 
    args?: Record<string, unknown>, 
    options: SafeInvokeOptions = {}
): Promise<T> {
    try {
        return await invoke<T>(cmd, args);
    } catch (error: unknown) {
        console.error(`IPC Error [${cmd}]:`, error);

        if (!options.silent) {
            const message = typeof error === 'string' 
                ? error 
                : (error instanceof Error ? error.message : String(error ?? "An unexpected error occurred"));
            
            const prefix = options.errorPrefix ? `${options.errorPrefix}: ` : "";
            
            // Access store directly for one-off side effect
            useAppStore.getState().addToast(`${prefix}${message}`, "error");
        }
        
        throw error;
    }
}
