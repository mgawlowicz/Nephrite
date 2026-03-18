import React, { useState, useRef, useEffect } from "react";
import styles from "./new-button.module.css";
import { invoke } from "@tauri-apps/api/core";
import { getErrorMessage } from "../../../../../utils/errorUtils";
import { useAppStore } from "../../../../../store/useAppStore";
import { logger } from "../../../../../utils/logger";

// SVGR Icons
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import FileIcon from "/assets/outlined-icons/new-icons/file-text-fill.svg?react";
import ArchiveIcon from "/assets/outlined-icons/new-icons/cube.svg?react";

export const NewButton: React.FC = () => {
    const [open, setOpen] = useState(false);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const activePanel = useAppStore((state) => state.activePanel);
    const panelPath = useAppStore((state) => state.panels[activePanel]?.path || "");

    // Zamknięcie dropdown po kliknięciu poza komponentem
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => { document.removeEventListener("mousedown", handleClickOutside); };
    }, []);


    const handleCreateFolder = async () => {
        if (!panelPath) return;
        const separator = panelPath.endsWith("\\") || panelPath.endsWith("/") ? "" : "/";
        const newFolderPath = `${panelPath}${separator}New Folder`;
        try {
            const actualPath = await invoke<string>("create_folder", { path: newFolderPath });
            useAppStore.getState().setEditingPath(activePanel, actualPath);
        } catch (err: unknown) {
            logger.error("Failed to create folder:", err);
            useAppStore.getState().addToast(`Failed to create folder: ${getErrorMessage(err)}`, "error");
        }
    };


    const handleCreateFile = async () => {
        if (!panelPath) return;
        const separator = panelPath.endsWith("\\") || panelPath.endsWith("/") ? "" : "/";
        const newFilePath = `${panelPath}${separator}New File.txt`;
        try {
            const actualPath = await invoke<string>("create_file", { path: newFilePath });
            useAppStore.getState().setEditingPath(activePanel, actualPath);
        } catch (err: unknown) {
            logger.error("Failed to create file:", err);
            useAppStore.getState().addToast(`Failed to create file: ${getErrorMessage(err)}`, "error");
        }
    };

    const isVirtualRoot = panelPath.startsWith("vfs://collection/");

    return (
        <div ref={wrapperRef} className={styles.wrapper}>
            <button
                onClick={() => {
                    if (!isVirtualRoot) setOpen((o) => !o);
                }}
                className={`${styles.button} ${open ? styles.active : ""} ${isVirtualRoot ? styles.disabled : ""}`}
                disabled={isVirtualRoot}
            >
                <PlusIcon className={styles.icon} />
                <span className={styles.label}>New</span>
            </button>

            {open && (
                <div className={styles.dropdown}>
                    <div
                        className={styles.dropdownItem}
                        onClick={() => {
                            void handleCreateFolder();
                            setOpen(false);
                        }}
                    >
                        <FolderIcon className={styles.itemIcon} />
                        <span>Folder</span>
                    </div>
                    <div
                        className={styles.dropdownItem}
                        onClick={() => {
                            void handleCreateFile();
                            setOpen(false);
                        }}
                    >
                        <FileIcon className={styles.itemIcon} />
                        <span>Text file</span>
                    </div>
                    <div
                        className={styles.dropdownItem}
                        onClick={() => {
                            alert("Nowe archiwum (funkcjonalność niezaimplementowana)");
                            setOpen(false);
                        }}
                    >
                        <ArchiveIcon className={styles.itemIcon} />
                        <span>Archive (zip)</span>
                    </div>
                </div>
            )}
        </div>
    );
};

