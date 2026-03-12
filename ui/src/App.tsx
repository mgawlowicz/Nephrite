import React, { useEffect } from "react";
import Header from "./features/header/Header";
import Sidebar from "./features/sidebar/Sidebar";
import MainView from "./features/MainView";
import { initEventListeners } from "./ipc/events";
import { emit } from "@tauri-apps/api/event";
import styles from "./App.module.css";
import { useAppStore } from "./store/useAppStore";

import { ToastContainer } from "./ui/toast/ToastContainer";
import { ContextMenuOverlay } from "./ui/context-menu/ContextMenuOverlay";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { QuickLook } from "./features/preview/QuickLook";

export default function App() {
    const theme = useAppStore((state) => state.theme);
    const loadCollections = useAppStore((state) => state.loadCollections);
    const loadConnections = useAppStore((state) => state.loadConnections);

    useEffect(() => {
        initEventListeners();
        loadCollections();
        loadConnections();
        emit("frontend-ready");
    }, []);

    const handleContextMenu = (e: React.MouseEvent) => {
        e.preventDefault();
    };


    useEffect(() => {
        document.documentElement.setAttribute("data-theme", theme);
    }, [theme]);

    useEffect(() => {
        const handleWindowDragOver = (e: DragEvent) => {
            e.preventDefault();
        };

        const handleWindowDrop = (e: DragEvent) => {
            e.preventDefault();
        };

        window.addEventListener("dragover", handleWindowDragOver);
        window.addEventListener("drop", handleWindowDrop);

        return () => {
            window.removeEventListener("dragover", handleWindowDragOver);
            window.removeEventListener("drop", handleWindowDrop);
        };
    }, []);


    return (
        <div className={styles.appContainer} onContextMenu={handleContextMenu}>
            <Header />
            <div className={styles.layout}>
                <ErrorBoundary name="Sidebar">
                    <Sidebar />
                </ErrorBoundary>
                <div className={styles.content}>
                    <ErrorBoundary name="Main Content">
                        <MainView />
                    </ErrorBoundary>
                </div>
            </div>
            <ToastContainer />
            <ContextMenuOverlay />
            <QuickLook />
        </div>
    );
}
