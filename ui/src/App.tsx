import React, { useEffect } from "react";
import Header from "./features/header/Header";
import Sidebar from "./features/sidebar/Sidebar";
import MainView from "./features/layout/MainView";
import { initEventListeners } from "./ipc/events";
import { emit } from "@tauri-apps/api/event";
import styles from "./App.module.css";
import { useAppStore } from "./store/useAppStore";

import { ToastContainer, ContextMenuOverlay, ErrorBoundary } from "./ui";
import { QuickLook } from "./features/preview/QuickLook";
import { DetailsModal } from "./features/panel/modals/details-modal/DetailsModal";
import { useShallow } from "zustand/react/shallow";

export default function App() {
    const { theme, loadCollections, loadConnections, detailsModal, setDetailsModal } = useAppStore(
        useShallow((state) => ({
            theme: state.theme,
            loadCollections: state.loadCollections,
            loadConnections: state.loadConnections,
            detailsModal: state.detailsModal,
            setDetailsModal: state.setDetailsModal,
        }))
    );

    useEffect(() => {
        void initEventListeners();
        void loadCollections();
        void loadConnections();
        void emit("frontend-ready");
    }, [loadCollections, loadConnections]);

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
            {detailsModal && (
                <DetailsModal entry={detailsModal} onClose={() => { setDetailsModal(null); }} />
            )}
        </div>
    );
}
