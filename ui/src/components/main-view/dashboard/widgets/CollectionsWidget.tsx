import React, { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import styles from "../dashboard.module.css";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath } from "../../../../ipc/commands";
import { scanCollection, CollectionScanPayload } from "../../../../ipc/commands";
import SectionWrapper from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddCollectionsModal } from "../../../sidebar/sections/collections/AddCollectionsModal";

function formatBytes(bytes: bigint): string {
    if (bytes === 0n) return "0 B";
    const k = 1024n;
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

export default function CollectionsWidget() {
    const collections = useAppStore((state) => state.collections);
    const theme = useAppStore((state) => state.theme);
    const isDark = theme === "dark";

    const [modalOpen, setModalOpen] = useState(false);

    // States for scanning
    const [scannedData, setScannedData] = useState<Record<string, CollectionScanPayload>>({});
    const [scanningIds, setScanningIds] = useState<Set<string>>(new Set());

    const leftSortKey = useAppStore((state) => state.leftPanel.sortKey);
    const leftSortDir = useAppStore((state) => state.leftPanel.sortDir);
    const rightSortKey = useAppStore((state) => state.rightPanel.sortKey);
    const rightSortDir = useAppStore((state) => state.rightPanel.sortDir);

    // Initial trigger and collection listener
    useEffect(() => {
        const idsToScan = collections.map(c => c.id);

        // Find which ids we haven't scanned (or are new)
        const unScanned = collections.filter(c => !scannedData[c.id] && !scanningIds.has(c.id));

        if (unScanned.length > 0) {
            setScanningIds(prev => {
                const next = new Set(prev);
                unScanned.forEach(c => next.add(c.id));
                return next;
            });

            unScanned.forEach(c => {
                scanCollection(c.id, c.paths).catch(err => {
                    console.error("Failed to start scan for collection:", c.id, err);
                });
            });
        }
    }, [collections]);

    // Tauri Event Listener for completions
    useEffect(() => {
        const unlistenPromise = listen<CollectionScanPayload>("collection-scan-complete", (event) => {
            const payload = event.payload;

            setScannedData(prev => ({
                ...prev,
                [payload.id]: payload
            }));

            setScanningIds(prev => {
                const next = new Set(prev);
                next.delete(payload.id);
                return next;
            });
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

            if (e.ctrlKey) {
                await setPanelPath("right", targetPath, rightSortKey, rightSortDir);
            } else {
                await setPanelPath("left", targetPath, leftSortKey, leftSortDir);
            }
        } catch (err) {
            console.error("Error opening collection:", err);
        }
    };

    return (
        <>
            <SectionWrapper color="#b86dff" title="Collections">
                <div className={styles.cardsGrid}>
                    {collections.map((c) => {
                        const iconSrc = c.icon || "/assets/outlined-icons/new-icons/folder-simple-fill.svg";
                        const iconColor = c.color || (isDark ? "#d2d2d2" : "#121212");

                        const stats = scannedData[c.id];
                        const isScanning = scanningIds.has(c.id);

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
                                className={!isDark ? cardStyles.iconDark : ""}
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
