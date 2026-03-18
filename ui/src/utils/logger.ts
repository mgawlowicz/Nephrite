/**
 * Centralized logging utility for Flux Commander.
 * Provides a unified way to log messages and errors, making it easy to 
 * redirect logs to a backend file or an external service (like Sentry) in the future.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

class Logger {
    private isDev = import.meta.env.DEV;

    private log(level: LogLevel, message: string, ...args: unknown[]) {
        const timestamp = new Date().toISOString();
        const prefix = `[${timestamp}] [${level.toUpperCase()}]`;

        if (level === "error") {
            console.error(prefix, message, ...args);
        } else if (level === "warn") {
            console.warn(prefix, message, ...args);
        } else if (this.isDev) {
            // Only log debug/info in development
            if (level === "info") {
                console.info(prefix, message, ...args);
            } else {
                console.debug(prefix, message, ...args);
            }
        }
    }

    debug(message: string, ...args: unknown[]) {
        this.log("debug", message, ...args);
    }

    info(message: string, ...args: unknown[]) {
        this.log("info", message, ...args);
    }

    warn(message: string, ...args: unknown[]) {
        this.log("warn", message, ...args);
    }

    error(message: string, error?: unknown, ...args: unknown[]) {
        this.log("error", message, error, ...args);
    }
}

export const logger = new Logger();
