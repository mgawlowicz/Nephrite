/**
 * Get the parent directory of a given path.
 * Handles both Windows backslash and Unix forward-slash separators.
 */
export function getParent(p: string): string {
    if (!p) return "";
    const sep = p.includes("\\") ? "\\" : "/";
    const idx = p.lastIndexOf(sep);
    if (idx <= 0) return "";
    return p.slice(0, idx);
}

export function normalizePath(p: string): string {
    if (!p) return "";
    // Replace backslashes with forward slashes
    let normalized = p.replace(/\\/g, "/");
    normalized = normalized.toLowerCase();

    // Remove trailing slash if not a drive root or vfs root
    if (normalized.length > 1 && normalized.endsWith("/")) {
        if (!normalized.match(/^[a-z]:\/$/)) {
            normalized = normalized.slice(0, -1);
        }
    }
    return normalized;
}

export function isSamePath(path1: string, path2: string): boolean {
    if (!path1 || !path2) return false;
    return normalizePath(path1) === normalizePath(path2);
}

export function isUnderPath(parent: string, child: string): boolean {
    if (!parent || !child) return false;
    const nParent = normalizePath(parent);
    const nChild = normalizePath(child);
    if (nParent === nChild) return true;
    const prefix = nParent.endsWith("/") ? nParent : nParent + "/";
    return nChild.startsWith(prefix);
}
