/**
 * Sanitizes error messages from the backend or frontend to be user-friendly
 * and avoid leaking internal system details like full paths or stack traces.
 */
export function getErrorMessage(err: unknown): string {
    if (!err) return "An unknown error occurred";

    let message = "";
    if (typeof err === "string") {
        message = err;
    } else if (err instanceof Error) {
        message = err.message;
    } else if (typeof err === "object" && err !== null) {
        try {
            message = JSON.stringify(err);
        } catch {
            message = String(err);
        }
    } else {
        message = String(err);
    }

    // Common sanitization logic

    // 2. Clean up common Tauri/Rust error prefixes if they exist
    message = message.replace(/^invoke error: /i, "");
    message = message.replace(/^error: /i, "");

    // 3. Handle specific known errors to make them more friendly
    const lowerMessage = message.toLowerCase();

    if (lowerMessage.includes("access is denied") ||
        lowerMessage.includes("permissiondenied") ||
        lowerMessage.includes("permission denied")) {
        return "Access denied. You don't have permission to perform this action.";
    }

    if (lowerMessage.includes("no such file") ||
        lowerMessage.includes("notfound") ||
        lowerMessage.includes("not found")) {
        return "The requested file or folder was not found.";
    }

    if (lowerMessage.includes("isadirectory") || lowerMessage.includes("is a directory")) {
        return "This action cannot be performed on a directory.";
    }

    if (lowerMessage.includes("notadirectory") || lowerMessage.includes("not a directory")) {
        return "The path is not a valid directory.";
    }

    // 4. Final Redaction for unknown errors
    // Use [path] to hide internal system paths in raw messages
    message = message.replace(/[a-zA-Z]:\\[\\\w\s.-]+/g, "[path]");
    message = message.replace(/\/[/\w\s.-]{2,}/g, (match) => {
        if (match.includes("/") && match.length > 5) return "[path]";
        return match;
    });

    // Limit length to avoid UI breakages
    if (message.length > 200) {
        message = message.substring(0, 197) + "...";
    }

    return message;
}
