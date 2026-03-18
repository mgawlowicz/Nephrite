
import React from 'react';
import { useAppStore } from "../../store/useAppStore";
import { AppState, Toast } from "../../store/types";
import styles from './toast.module.css';

// SVG Icons
const InfoIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
);

const SuccessIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
    </svg>
);

const ErrorIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
    </svg>
);

const WarningIcon = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
);

const CloseIcon = () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
);

export const ToastContainer: React.FC = () => {
    const toasts = useAppStore((state: AppState) => state.toasts);
    const removeToast = useAppStore((state: AppState) => state.removeToast);

    return (
        <div className={styles.container}>
            {toasts.map((toast: Toast) => (
                <div key={toast.id} className={`${styles.toast} ${styles[toast.type]}`}>
                    <div className={styles.icon}>
                        {toast.type === 'info' && <InfoIcon />}
                        {toast.type === 'success' && <SuccessIcon />}
                        {toast.type === 'error' && <ErrorIcon />}
                        {toast.type === 'warning' && <WarningIcon />}
                    </div>
                    <div className={styles.message}>{toast.message}</div>
                    <button className={styles.close} onClick={() => { removeToast(toast.id); }}>
                        <CloseIcon />
                    </button>
                </div>
            ))}
        </div>
    );
};
