import React, { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import styles from "../dashboard.module.css";
import { getErrorMessage } from "../../../utils/errorUtils";
import { useAppStore } from "../../../store/useAppStore";
import { setPanelPath } from "../../../ipc/commands";
import { scanCollection, CollectionScanPayload } from "../../../ipc/commands";
import SectionWrapper from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddCollectionsModal } from "../../../ui/modals/AddCollectionsModal";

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
    const collections = useAppStore((state) => state.collections);
    const scannedData = useAppStore((state) => state.collectionStats);
    const scanningIds = useAppStore((state) => state.scanningCollectionIds);
    const updateCollectionStats = useAppStore((state) => state.updateCollectionStats);
    const setCollectionScanning = useAppStore((state) => state.setCollectionScanning);

    const [modalOpen, setModalOpen] = useState(false);

    const leftSortKey = useAppStore((state) => state.leftPanel.sortKey);
    const leftSortDir = useAppStore((state) => state.leftPanel.sortDir);
    const rightSortKey = useAppStore((state) => state.rightPanel.sortKey);
    const rightSortDir = useAppStore((state) => state.rightPanel.sortDir);
    const activePanel = useAppStore((state) => state.activePanel);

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

            const panelId = e.ctrlKey ? (activePanel === "left" ? "right" : "left") : activePanel;
            if (panelId === "right") {
                await setPanelPath("right", targetPath, rightSortKey, rightSortDir);
            } else {
                await setPanelPath("left", targetPath, leftSortKey, leftSortDir);
            }
        } catch (err: unknown) {
            console.error("Error opening collection:", err);
            useAppStore.getState().addToast(`Failed to open collection: ${getErrorMessage(err)}`, "error");
        }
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
                                isScanning={isScanning}
                                files={stats?.files}
                                folders={stats?.folders}
                                sizeStr={sizeStr}
                            />
                        );
                    })}

                    {collections.length < 10 && (
                        <div className={cardStyles.addCard} onClick={() => setModalOpen(true)}>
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
            />
        </>
    );
}
