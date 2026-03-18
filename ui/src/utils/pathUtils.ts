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

export function isSamePath(path1: string, path2: string): boolean {
    if (!path1 || !path2) return false;

    // Helper ujednolicający ścieżki
    const normalizePath = (p: string) => {
        // Zastępuje backslashe slaszami
        let normalized = p.replace(/\\/g, "/");

        // Jeśli to nie vfs:// ani dysk typu C:/ to zamień na lowercase
        // Na Windows lokalne ścieżki są case in-sensitive
        // a vfs radzi sobie z case sensitivity, ale na wypadek VFS możemy pominąć lowercasing,
        // jednak zazwyczaj dla kolekcji vfs://collection/... chcemy dokładnego matchu, 
        // lub nie ma w nim dużych znaków
        normalized = normalized.toLowerCase();

        // Usuń slash z końca jeśli nie jest to na przykład 'C:/' lub 'vfs://'
        // Pozwalamy na usunięcie z '/' oraz np. 'vfs://collection/123/' -> 'vfs://collection/123'
        if (normalized.length > 1 && normalized.endsWith("/")) {
            // Zachowaj slash dla korzeni dysków, np. c:/
            if (!(/^[a-z]:\/$/.exec(normalized))) {
                normalized = normalized.slice(0, -1);
            }
        }
        return normalized;
    }

    return normalizePath(path1) === normalizePath(path2);
}
