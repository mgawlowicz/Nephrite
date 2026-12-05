import React, { useState, useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import styles from "../dashboard.module.css";
import { useAppStore } from "../../../store/useAppStore";
import { scanCollection, CollectionScanPayload } from "../../../ipc/commands";
import { SectionWrapper } from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";
import cardStyles from "../components/DashboardCard.module.css";
import { AddCollectionsModal } from "../../../ui";
import { useShallow } from "zustand/react/shallow";
import { AppState } from "../../../store/types";
import { useSidebarContextMenu } from "../../sidebar/hooks/useSidebarContextMenu";
import { formatBytes } from "../../../utils/formatters";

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
        removeFromCollections,
    } = useAppStore(
        useShallow((s: AppState) => ({
            collections: s.collections,
            scannedData: s.collectionStats,
            scanningIds: s.scanningCollectionIds,
            updateCollectionStats: s.updateCollectionStats,
            setCollectionScanning: s.setCollectionScanning,
            activePanel: s.activePanel,
            removeFromCollections: s.removeFromCollections,
        }))
    );

    const [modalOpen, setModalOpen] = useState(false);
    const [editData, setEditData] = useState<{ id: string; label: string; paths: string[]; icon?: string; color?: string } | undefined>(undefined);

    const { handleNavigate, showCollectionMenu } = useSidebarContextMenu(activePanel);

    // Initial trigger and collection listener
    useEffect(() => {
        // Find which ids we haven't scanned (or are new)
        const unScanned = collections.filter(c => !scannedData[c.id] && !scanningIds.includes(c.id));

        if (unScanned.length > 0) {
            unScanned.forEach(c => {
                setCollectionScanning(c.id, true);
                void scanCollection(c.id, c.paths).catch((err: unknown) => {
                    console.error("Failed to start scan for collection:", c.id, err);
                    setCollectionScanning(c.id, false);
                });
            });
        }
    }, [collections, scannedData, scanningIds, setCollectionScanning]);

    // Tauri Event Listener for completions
    useEffect(() => {
        const unlistenPromise = listen<CollectionScanPayload>("collection-scan-complete", (event) => {
            const payload = event.payload;
            updateCollectionStats(payload.id, payload);
            setCollectionScanning(payload.id, false);
        });

        return () => {
            void unlistenPromise.then(unlisten => { unlisten(); });
        };
    }, [updateCollectionStats, setCollectionScanning]);

    const handleClick = async (e: React.MouseEvent, collectionId: string) => {
        const collection = collections.find(c => c.id === collectionId);
        if (!collection) return;

        const targetPath = collection.paths.length === 1 && collection.is_dir
            ? collection.paths[0]
            : `vfs://collection/${collection.id}`;

        await handleNavigate(targetPath, { isMeta: e.ctrlKey || e.metaKey });
    };

    const handleContextMenu = (e: React.MouseEvent, collectionId: string) => {
        const item = collections.find(c => c.id === collectionId);
        if (!item) return;

        showCollectionMenu(e, item, () => {
            setEditData({
                id: item.id,
                label: item.label,
                paths: item.paths,
                icon: item.icon,
                color: item.color
            });
            setModalOpen(true);
        }, () => { void removeFromCollections(item.id); });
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
                                sizeStr = formatBytes(Number(bytes));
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
                                onContextMenu={(e) => { handleContextMenu(e, c.id); }}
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
                onClose={() => { setModalOpen(false); }}
                initialData={editData}
            />
        </>
    );
}
