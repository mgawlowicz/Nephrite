import React, { useState } from "react";
import styles from "./addCollectionsModal.module.css";
import { pickDirectory } from "../../ipc/commands";
import { useAppStore } from "../../store/useAppStore";

import { COLLECTION_ICONS } from "./collectionIcons";
import CloseIcon from "/assets/outlined-icons/close.svg?react";
import FolderOpenIcon from "/assets/outlined-icons/folder-open.svg?react";

interface AddCollectionsModalProps {
    open: boolean;
    onClose: () => void;
    initialData?: {
        id: string;
        label: string;
        paths: string[];
        icon?: string;
        color?: string;
    };
}



const COLORS = [
    { name: "Default", value: "#939393" },
    { name: "Purple", value: "#A855F7" },
    { name: "Blue", value: "#3B82F6" },
    { name: "Green", value: "#10B981" },
    { name: "Red", value: "#EF4444" },
    { name: "Orange", value: "#F59E0B" },
    { name: "Pink", value: "#EC4899" },
    { name: "Cyan", value: "#06B6D4" },
    { name: "Indigo", value: "#6366F1" },
];

export const AddCollectionsModal: React.FC<AddCollectionsModalProps> = ({
    open,
    onClose,
    initialData,
}) => {
    const [label, setLabel] = useState("");
    const [paths, setPaths] = useState<string[]>([]);
    const [selectedIconId, setSelectedIconId] = useState(COLLECTION_ICONS[0].id);
    const [selectedColor, setSelectedColor] = useState(COLORS[0].value);

    const addToCollections = useAppStore((state) => state.addToCollections);

    const resetState = () => {
        setLabel("");
        setPaths([]);
        setSelectedIconId(COLLECTION_ICONS[0].id);
        setSelectedColor(COLORS[0].value);
    };

    React.useEffect(() => {
        if (open) {
            if (initialData) {
                setLabel(initialData.label);
                setPaths(initialData.paths);

                const matchedIcon = COLLECTION_ICONS.find(i => i.src === initialData.icon);
                if (matchedIcon) setSelectedIconId(matchedIcon.id);
                else setSelectedIconId(COLLECTION_ICONS[0].id);

                setSelectedColor(initialData.color ?? COLORS[0].value);
            } else {
                resetState();
            }
        }
    }, [open, initialData]);

    if (!open) return null;

    const handleClose = () => {
        resetState();
        onClose();
    };

    const handleBrowse = async () => {
        try {
            const selected = await pickDirectory();
            if (selected) {
                if (!paths.includes(selected)) {
                    setPaths((prev) => [...prev, selected]);
                }
                if (!label && paths.length === 0) {
                    const parts = selected.split(/[\\/]/);
                    const lastPart = parts[parts.length - 1] || parts[parts.length - 2];
                    if (lastPart) setLabel(lastPart);
                }
            }
        } catch (error: unknown) {
            console.error("[AddCollectionsModal] pickDirectory error:", error);
        }
    };

    const handleRemovePath = (pathToErase: string) => {
        setPaths(paths.filter(p => p !== pathToErase));
    };

    const handleSubmit = async () => {
        const trimmedLabel = label.trim();

        if (!trimmedLabel || paths.length === 0) return;

        const selectedIcon = COLLECTION_ICONS.find(i => i.id === selectedIconId);

        await addToCollections({
            id: initialData?.id || crypto.randomUUID(),
            paths: paths,
            label: trimmedLabel,
            icon: selectedIcon?.src,
            color: selectedColor,
            is_dir: true,
            has_subdirs: true,
        });

        handleClose();
    };

    const canSubmit = label.trim().length > 0 && paths.length > 0;

    return (
        <div className={styles.overlay} onClick={handleClose}>
            <div className={styles.modal} onClick={(e) => { e.stopPropagation(); }}>
                <div className={styles.header}>
                    <p className={styles.title}>{initialData ? "Edit Collection" : "New Collection Item"}</p>
                    <div className={styles.closeButton} onClick={handleClose}>
                        <CloseIcon />
                    </div>
                </div>

                <div className={styles.form}>
                    <div className={styles.section}>
                        <label className={styles.label}>General Information</label>
                        <div className={styles.fieldGroup}>
                            <input
                                className={styles.input}
                                value={label}
                                onChange={(e) => { setLabel(e.target.value); }}
                                placeholder="Collection name (e.g. Work Projects)"
                                spellCheck={false}
                            />
                        </div>
                        <div className={styles.pathRow}>
                            <button type="button" className={styles.browseButton} onClick={handleBrowse}>
                                <FolderOpenIcon />
                                Add Location
                            </button>
                        </div>
                        {paths.length > 0 && (
                            <ul className={styles.pathsList}>
                                {paths.map((p) => (
                                    <li key={p} className={styles.pathItem}>
                                        <span className={styles.pathText} title={p}>{p}</span>
                                        <button
                                            type="button"
                                            className={styles.removePathButton}
                                            onClick={() => { handleRemovePath(p); }}
                                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', opacity: 0.6 }}
                                        >
                                            <CloseIcon width={16} height={16} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {paths.length === 0 && (
                            <span className={styles.pathDisplay}>No locations added</span>
                        )}
                    </div>

                    <div className={styles.section}>
                        <label className={styles.label}>Appearance</label>
                        <div className={styles.selectionContainer}>
                            <div className={styles.iconGrid}>
                                {COLLECTION_ICONS.map(({ id, Component }) => (
                                    <button
                                        key={id}
                                        type="button"
                                        className={`${styles.iconOption} ${selectedIconId === id ? styles.iconOptionActive : ""}`}
                                        onClick={() => { setSelectedIconId(id); }}
                                        style={{ color: selectedColor }}
                                    >
                                        <Component
                                            width={18}
                                            height={18}
                                            style={{ fill: selectedColor }}
                                        />
                                    </button>
                                ))}
                            </div>
                            <div className={styles.colorGrid}>
                                {COLORS.map((c) => (
                                    <button
                                        key={c.name}
                                        type="button"
                                        title={c.name}
                                        className={`${styles.colorOption} ${selectedColor === c.value ? styles.colorOptionActive : ""}`}
                                        onClick={() => { setSelectedColor(c.value); }}
                                    >
                                        <div
                                            className={styles.colorInner}
                                            style={{ backgroundColor: c.value }}
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                <div className={styles.actions}>
                    <button
                        type="button"
                        className={styles.confirmButton}
                        onClick={handleSubmit}
                        disabled={!canSubmit}
                    >
                        {initialData ? "Save Changes" : "Create Collection"}
                    </button>
                </div>
            </div>
        </div>
    );
};