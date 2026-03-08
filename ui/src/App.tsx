import React, { useEffect } from "react";
import Header from "./components/header/Header";
import Sidebar from "./components/sidebar/Sidebar";
import MainView from "./components/main-view/MainView";
import { initEventListeners } from "./ipc/events";
import { emit } from "@tauri-apps/api/event";
import styles from "./App.module.css";
import { useAppStore } from "./store/useAppStore";

import { ToastContainer } from "./components/common/toast/ToastContainer";
import { ContextMenuOverlay } from "./components/overlays/context-menu/ContextMenuOverlay";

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
                <Sidebar />
                <div className={styles.content}>
                    <MainView />
                </div>
            </div>
            <ToastContainer />
            <ContextMenuOverlay />
        </div>
    );
}
