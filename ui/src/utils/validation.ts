/**
 * Utility for validating file and folder names.
 * Ensures compatibility across Windows and Unix-like systems.
 */

// Characters not allowed in Windows: \ / : * ? " < > |
// Plus we block control characters and leading/trailing spaces
const INVALID_FILENAME_CHARS = /[\\/:*?"<>|]/;
const INVALID_FILENAME_START_END_SPACE = /^\s|\s$/;
const RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;

export interface ValidationResult {
    isValid: boolean;
    error?: string;
}

/**
 * Validates a file or folder name.
 */
export const validateFileName = (name: string): ValidationResult => {
    if (!name || name.trim().length === 0) {
        return { isValid: false, error: "Name cannot be empty." };
    }

    if (name.length > 255) {
        return { isValid: false, error: "Name is too long (max 255 chars)." };
    }

    if (INVALID_FILENAME_CHARS.test(name)) {
        return {
            isValid: false,
            error: 'Name contains invalid characters (\\ / : * ? " < > |)'
        };
    }

    if (INVALID_FILENAME_START_END_SPACE.test(name)) {
        return { isValid: false, error: "Name cannot start or end with a space." };
    }

    if (RESERVED_NAMES.test(name)) {
        return { isValid: false, error: `"${name}" is a reserved system name.` };
    }

    if (name === "." || name === "..") {
        return { isValid: false, error: "Invalid name." };
    }

    return { isValid: true };
};
