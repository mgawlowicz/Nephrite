
import { StateCreator } from "zustand";
import { AppState, NotificationSlice, Toast } from "../types";

export const createNotificationSlice: StateCreator<AppState, [], [], NotificationSlice> = (set) => ({
    toasts: [],
    addToast: (message, type, timeout = 3000) => {
        const id = Math.random().toString(36).substring(2, 9);
        const newToast: Toast = { id, message, type, timeout };

        set((state) => ({ toasts: [...state.toasts, newToast] }));

        if (timeout > 0) {
            setTimeout(() => {
                set((state) => ({
                    toasts: state.toasts.filter((t) => t.id !== id),
                }));
            }, timeout);
        }
    },
    removeToast: (id) =>
        { set((state) => ({
            toasts: state.toasts.filter((t) => t.id !== id),
        })); },
});
