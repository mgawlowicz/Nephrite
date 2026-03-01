import React from "react";
import styles from "./tab-bar.module.css";
import { useAppStore } from "../../../../../store/useAppStore";
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import HouseIcon from "/assets/outlined-icons/new-icons/house-fill.svg?react";
import CloseIcon from "/assets/outlined-icons/close.svg?react";
import { usePanelActions } from "../../hooks/usePanelActions";

interface TabBarProps {
    panelId: "left" | "right";
}

export const TabBar: React.FC<TabBarProps> = ({ panelId }) => {
    const panel = useAppStore((state) =>
        panelId === "left" ? state.leftPanel : state.rightPanel
    );
    const { closeTab, moveTab } = useAppStore();
    const { addTabAndNavigate, switchTabAndNavigate } = usePanelActions(panelId);

    const [draggedIndex, setDraggedIndex] = React.useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = React.useState<number | null>(null);

    const connections = useAppStore((state) => state.connections);
    const collections = useAppStore((state) => state.collections);

    const getFolderName = (path: string) => {
        if (!path || path === "") return "Home";

        if (path.startsWith("ftp://")) {
            const pathWithoutScheme = path.slice(6);
            const segments = pathWithoutScheme.split("/").filter(Boolean);
            if (segments.length === 0) return "FTP";

            // If it's the root of a connection (only ID segment)
            if (segments.length === 1) {
                const connId = segments[0];
                const conn = connections.find(c => c.id === connId);
                return conn ? `FTP: ${conn.label}` : `FTP: ${connId}`;
            }

            // Otherwise, return the last segment
            return segments[segments.length - 1];
        }

        if (path.startsWith("vfs://collection/")) {
            const id = path.slice(17);
            const col = collections.find(c => c.id === id);
            return col ? col.label : `Collection`;
        }

        const cleanPath = path.replace(/[\\\/]$/, "");
        const parts = cleanPath.split(/[\\\/]/);
        return parts[parts.length - 1] || path;
    };

    const handleDragStart = (e: React.DragEvent<HTMLDivElement>, index: number) => {
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("application/x-flux-tab", `${panelId}:${index}`);

        // Set dragging opacity cleanly
        const target = e.currentTarget as HTMLElement;
        setTimeout(() => {
            if (target) target.style.opacity = "0.5";
        }, 0);
    };

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>, index: number) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        if (draggedIndex !== null && draggedIndex !== index) {
            setDragOverIndex(index);
        }
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>, index: number) => {
        e.preventDefault(); // Must have this for drop to fire
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>, index: number) => {
        e.preventDefault();
        e.stopPropagation();

        const data = e.dataTransfer.getData("application/x-flux-tab");
        if (data) {
            const [sourcePanel, fromIndexStr] = data.split(":");
            const fromIndex = parseInt(fromIndexStr, 10);

            if (sourcePanel === panelId && !isNaN(fromIndex) && fromIndex !== index) {
                moveTab(panelId, fromIndex, index);
            }
        }

        setDraggedIndex(null);
        setDragOverIndex(null);
        (e.currentTarget as HTMLElement).style.opacity = "1";
    };

    const handleDragEnd = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setDraggedIndex(null);
        setDragOverIndex(null);
        (e.currentTarget as HTMLElement).style.opacity = "1";
    };

    return (
        <div
            className={styles.tabBar}
            onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "none";
            }}
            onDrop={(e) => {
                e.preventDefault();
                setDraggedIndex(null);
                setDragOverIndex(null);
            }}
        >
            {panel.tabs.map((tab, index) => (
                <div
                    key={tab.id}
                    draggable={true}
                    onDragStart={(e) => handleDragStart(e, index)}
                    onDragEnter={(e) => handleDragEnter(e, index)}
                    onDragOver={(e) => handleDragOver(e, index)}
                    onDrop={(e) => handleDrop(e, index)}
                    onDragEnd={handleDragEnd}
                    className={[
                        styles.tab,
                        panel.activeTabIndex === index ? styles.active : "",
                        dragOverIndex === index && draggedIndex !== index ? styles.dragOver : "",
                    ].join(" ")}
                    onClick={() => switchTabAndNavigate(index)}
                    title={tab.path}
                >
                    <div className={styles.tabContent}>
                        {tab.path === "" ? (
                            <HouseIcon className={styles.tabIcon} />
                        ) : tab.path.startsWith("vfs://collection/") ? (
                            (() => {
                                const id = tab.path.slice(17);
                                const currentCollection = collections.find((c) => c.id === id);
                                if (currentCollection && currentCollection.icon) {
                                    return (
                                        <div
                                            className={styles.tabIcon}
                                            style={{
                                                backgroundColor: currentCollection.color || "currentColor",
                                                WebkitMaskImage: `url(${currentCollection.icon})`,
                                                maskImage: `url(${currentCollection.icon})`,
                                                WebkitMaskRepeat: "no-repeat",
                                                maskRepeat: "no-repeat",
                                                WebkitMaskSize: "contain",
                                                maskSize: "contain",
                                                width: "16px",
                                                height: "16px",
                                                display: "inline-block"
                                            }}
                                        />
                                    );
                                }
                                return <FolderIcon className={styles.tabIcon} />;
                            })()
                        ) : (
                            <FolderIcon className={styles.tabIcon} />
                        )}
                        <span className={styles.tabName}>{getFolderName(tab.path)}</span>
                    </div>
                    <div
                        className={styles.closeBtn}
                        onClick={(e) => {
                            e.stopPropagation();
                            closeTab(panelId, index);
                        }}
                    >
                        <CloseIcon />
                    </div>
                </div>
            ))}
            <button
                className={styles.addTabBtn}
                onClick={() => addTabAndNavigate()}
                title="New Tab"
            >
                <PlusIcon />
            </button>
        </div>
    );
};