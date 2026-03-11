import React, { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import styles from "../dashboard.module.css";
import { getErrorMessage } from "../../../utils/errorUtils";
import { useAppStore } from "../../../store/useAppStore";
import { getOtherPanelId } from "../../../store/types";
import { setPanelPath } from "../../../ipc/commands";
import { scanCollection, CollectionScanPayload } from "../../../ipc/commands";
import SectionWrapper from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddCollectionsModal } from "../../../ui/modals/AddCollectionsModal";
import PencilIcon from "/assets/outlined-icons/new-icons/pen.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";
import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../store/types";

function formatBytes(bytes: bigint): string {
    if (bytes === BigInt(0)) return "0 B";
    const k = BigInt(1024);
    const sizes = ["B", "KB", "MB", "GB", "TB", "PB"];
    let i = 0;
    let b = bytes;
    while (b >= k && i < sizes.length - 1) {
        b /= k;
        i++;
    }
    // W JS łatwiej to sformatować dla przyjaznego UI używając Number()
    // By uzyskać np 1.5 GB obliczmy resztę dla ułamka
    const exactNum = Number(bytes) / Math.pow(1024, i);
    // 1 dziesiętna jeśli nie B
    return `${i === 0 ? exactNum : exactNum.toFixed(2)} ${sizes[i]}`;
}

interface WrapperProps {
    id: string;
    isDragOverlay?: boolean;
}

export default function CollectionsWidget(props: WrapperProps) {

    const {
        collections,
        scannedData,
        scanningIds,
        updateCollectionStats,
        setCollectionScanning,
        activePanel,
        panels,
        addTab,
        removeFromCollections,
        showContextMenu
    } = useAppStore(
        useShallow((s: AppState) => ({
            collections: s.collections,
            scannedData: s.collectionStats,
            scanningIds: s.scanningCollectionIds,
            updateCollectionStats: s.updateCollectionStats,
            setCollectionScanning: s.setCollectionScanning,
            activePanel: s.activePanel,
            panels: s.panels,
            addTab: s.addTab,
            removeFromCollections: s.removeFromCollections,
            showContextMenu: s.showContextMenu
        }))
    );

    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ id: string; label: string; paths: string[]; icon?: string; color?: string } | undefined>(undefined);

    // Initial trigger and collection listener
    useEffect(() => {
        // Find which ids we haven't scanned (or are new)
        const unScanned = collections.filter(c => !scannedData[c.id] && !scanningIds.includes(c.id));

        if (unScanned.length > 0) {
            unScanned.forEach(c => {
                setCollectionScanning(c.id, true);
                scanCollection(c.id, c.paths).catch(err => {
                    console.error("Failed to start scan for collection:", c.id, err);
                    setCollectionScanning(c.id, false);
                });
            });
        }
    }, [collections, scannedData, scanningIds]);

    // Tauri Event Listener for completions
    useEffect(() => {
        const unlistenPromise = listen<CollectionScanPayload>("collection-scan-complete", (event) => {
            const payload = event.payload;
            updateCollectionStats(payload.id, payload);
            setCollectionScanning(payload.id, false);
        });

        return () => {
            unlistenPromise.then(unlisten => unlisten());
        };
    }, []);

    const handleClick = async (e: React.MouseEvent, collectionId: string) => {
        try {
            const collection = collections.find(c => c.id === collectionId);
            if (!collection) return;

            // Jeśli kolekcja ma dokładnie jeden folder, nawigujemy do niego bezpośrednio
            // Jeśli ma więcej (multi-folder), używamy widoku wirtualnego vfs://
            const targetPath = collection.paths.length === 1
                ? collection.paths[0]
                : `vfs://collection/${collection.id}`;

            const state = useAppStore.getState();
            let targetPanelId = state.layout[0];
            
            if (e.ctrlKey) {
                if (state.layout.length >= 2) {
                    targetPanelId = state.layout[1];
                } else {
                    state.splitPanel(targetPanelId);
                    targetPanelId = useAppStore.getState().layout[1];
                }
            }
            const p = useAppStore.getState().panels[targetPanelId];
            await setPanelPath(targetPanelId, targetPath, p?.sortKey || "type", p?.sortDir || "asc");
        } catch (err: unknown) {
            console.error("Error opening collection:", err);
            useAppStore.getState().addToast(`Failed to open collection: ${getErrorMessage(err)}`, "error");
        }
    };

    const handleContextMenu = (e: React.MouseEvent, collectionId: string) => {
        e.preventDefault();
        e.stopPropagation();

        const item = collections.find(c => c.id === collectionId);
        if (!item) return;

        const targetPath = item.paths.length === 1
            ? item.paths[0]
            : `vfs://collection/${item.id}`;

        showContextMenu(e.clientX, e.clientY, [
            {
                type: "custom_action",
                id: "openCollection",
                label: "Open",
                onClick: () => handleClick(e, item.id)
            },
            {
                type: "custom_action",
                id: "openInNewTab",
                label: "Open in New Tab",
                onClick: () => {
                    addTab(activePanel, targetPath);
                    const p = useAppStore.getState().panels[activePanel];
                    setPanelPath(activePanel, targetPath, p?.sortKey || "name", p?.sortDir || "asc");
                }
            },
            {
                type: "custom_action",
                id: "openInOtherPanel",
                label: "Open in Other Panel",
                onClick: () => {
                    const state = useAppStore.getState();
                    let otherPanel = getOtherPanelId(state, activePanel);
                    if (otherPanel === activePanel && Object.keys(state.panels).length === 1) {
                        state.splitPanel(activePanel);
                        otherPanel = useAppStore.getState().activePanel;
                    }
                    addTab(otherPanel, targetPath);
                    const p = useAppStore.getState().panels[otherPanel];
                    setPanelPath(otherPanel, targetPath, p?.sortKey || "type", p?.sortDir || "asc");
                }
            },
            { type: "separator", id: "sep1" },
            {
                type: "custom_action",
                id: "editCollection",
                label: "Edit Collection",
                icon: <PencilIcon className="fillIcon" />,
                onClick: () => {
                    setEditData({
                        id: item.id,
                        label: item.label,
                        paths: item.paths,
                        icon: item.icon,
                        color: item.color
                    });
                    setModalOpen(true);
                }
            },
            {
                type: "custom_action",
                id: "deleteCollection",
                label: "Delete",
                icon: <TrashIcon className="fillIcon" />,
                onClick: () => removeFromCollections(item.id)
            }
        ], { panelId: activePanel, target: null, selection: [] });
    };

    return (
        <>
            <SectionWrapper color="#b86dff" title="Collections" {...props}>
                <div className={styles.cardsGrid}>
                    {collections.map((c) => {
                        const iconSrc = c.icon || "/assets/outlined-icons/new-icons/folder-simple-fill.svg";
                        const iconColor = c.color || "var(--dash-text)";

                        const stats = scannedData[c.id];
                        const isScanning = scanningIds.includes(c.id);

                        // Parse String bytes coming from Rust u128 safe transfer
                        let sizeStr: string | undefined;
                        if (stats) {
                            try {
                                const bytes = BigInt(stats.bytes);
                                sizeStr = formatBytes(bytes);
                            } catch {
                                sizeStr = "0 B";
                            }
                        }

                        return (
                            <DashboardCard
                                key={c.id}
                                title={c.label}
                                icon={iconSrc}
                                iconMask={{ color: iconColor }}
                                tooltip={c.id}
                                onClick={(e) => handleClick(e, c.id)}
                                onContextMenu={(e) => handleContextMenu(e, c.id)}
                                isScanning={isScanning}
                                files={stats?.files}
                                folders={stats?.folders}
                                sizeStr={sizeStr}
                            />
                        );
                    })}

                    {collections.length < 10 && (
                        <div className={cardStyles.addCard} onClick={() => {
                            setEditData(undefined);
                            setModalOpen(true);
                        }}>
                            <img
                                src="/assets/outlined-icons/new-icons/plus.svg"
                                className={cardStyles.autoInvert}
                                alt="Add"
                            />
                            <span>Add item</span>
                        </div>
                    )}
                </div>
            </SectionWrapper>

            <AddCollectionsModal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                initialData={editData}
            />
        </>
    );
}
