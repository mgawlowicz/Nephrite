/**
 * ThumbnailQueue — limits concurrent IPC thumbnail requests.
 *
 * Without this, opening a directory with 200+ images fires 200 concurrent
 * getThumbnail() IPC calls, overwhelming the Rust runtime and crashing the app.
 *
 * Usage:
 *   thumbnailQueue.request(path, 128, abortSignal)
 */

import { getThumbnail } from "../ipc/commands";

interface QueueItem {
    path: string;
    size: number;
    signal?: AbortSignal;
    resolve: (value: string) => void;
    reject: (reason: unknown) => void;
}

class ThumbnailQueue {
    private running = 0;
    private queue: QueueItem[] = [];
    private readonly maxConcurrency: number;

    constructor(maxConcurrency = 6) {
        this.maxConcurrency = maxConcurrency;
    }

    async request(path: string, size: number, signal?: AbortSignal): Promise<string> {
        // Already cancelled before we even start
        if (signal?.aborted) {
            return Promise.reject(new DOMException("Aborted", "AbortError"));
        }

        if (this.running < this.maxConcurrency) {
            return this.run(path, size, signal);
        }

        // Queue the request and wait
        return new Promise<string>((resolve, reject) => {
            const item: QueueItem = { path, size, signal, resolve, reject };

            // If the caller aborts while we're still queued, remove from queue
            if (signal) {
                const onAbort = () => {
                    const idx = this.queue.indexOf(item);
                    if (idx !== -1) {
                        this.queue.splice(idx, 1);
                        reject(new DOMException("Aborted", "AbortError"));
                    }
                };
                signal.addEventListener("abort", onAbort, { once: true });
            }

            this.queue.push(item);
        });
    }

    private async run(path: string, size: number, signal?: AbortSignal): Promise<string> {
        this.running++;
        try {
            if (signal?.aborted) {
                throw new DOMException("Aborted", "AbortError");
            }
            return await getThumbnail(path, size);
        } finally {
            this.running--;
            this.processNext();
        }
    }

    private processNext() {
        while (this.queue.length > 0 && this.running < this.maxConcurrency) {
            const next = this.queue.shift();
            if (!next) break;

            // Skip items that were aborted while waiting in queue
            if (next.signal?.aborted) {
                next.reject(new DOMException("Aborted", "AbortError"));
                continue;
            }

            // Start the request — resolve/reject flow is handled via the promise
            this.run(next.path, next.size, next.signal)
                .then(next.resolve)
                .catch(next.reject);
        }
    }
}

export const thumbnailQueue = new ThumbnailQueue(6);
