import React from "react";
import styles from "./confirmModal.module.css";

interface ConfirmModalProps {
    open: boolean;
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm: () => void;
    onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
    open,
    title,
    message,
    confirmText = "Confirm",
    cancelText = "Cancel",
    onConfirm,
    onCancel,
}) => {
    if (!open) return null;

    return (
        <div className={styles.overlay} onClick={onCancel} onContextMenu={(e) => { e.preventDefault(); }}>
            <div className={styles.modal} onClick={(e) => { e.stopPropagation(); }}>
                <div className={styles.header}>
                    <p className={styles.title}>{title}</p>
                    <div className={styles.closeButton} onClick={onCancel}>
                        <img src="/assets/outlined-icons/close.svg" alt="Close" />
                    </div>
                </div>

                <div className={styles.content}>
                    <p className={styles.message}>{message}</p>
                </div>

                <div className={styles.footer}>
                    <button className={styles.cancelButton} onClick={onCancel}>
                        {cancelText}
                    </button>
                    <button className={styles.confirmButton} onClick={onConfirm}>
                        {confirmText}
                    </button>
                </div>
            </div>
        </div>
    );
};
