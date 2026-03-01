import React, { useState } from "react";
import styles from "./addCollectionsModal.module.css";
import { pickDirectory } from "../../../../ipc/commands";
import { useAppStore } from "../../../../store/useAppStore";

// Importy ikon SVG przez SVGR (?react)
import ArchiveIcon from "/assets/outlined-icons/new-icons/collections-icons/archive-fill.svg?react";
import BrainIcon from "/assets/outlined-icons/new-icons/collections-icons/brain-fill.svg?react";
import CodeIcon from "/assets/outlined-icons/new-icons/collections-icons/code-fill.svg?react";
import CrownIcon from "/assets/outlined-icons/new-icons/collections-icons/crown-fill.svg?react";
import DatabaseIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react";
import FileArchiveIcon from "/assets/outlined-icons/new-icons/collections-icons/file-archive-fill.svg?react";
import FolderLockIcon from "/assets/outlined-icons/new-icons/collections-icons/folder-lock-fill.svg?react";
import FolderStarIcon from "/assets/outlined-icons/new-icons/collections-icons/folder-star-fill.svg?react";
import GameIcon from "/assets/outlined-icons/new-icons/collections-icons/game-controller-fill.svg?react";
import HardDriveIcon from "/assets/outlined-icons/new-icons/collections-icons/hard-drive-fill.svg?react";
import ImageIcon from "/assets/outlined-icons/new-icons/collections-icons/image-fill.svg?react";
import JoystickIcon from "/assets/outlined-icons/new-icons/collections-icons/joystick-fill.svg?react";
import MusicIcon from "/assets/outlined-icons/new-icons/collections-icons/music-notes-fill.svg?react";
import StarIcon from "/assets/outlined-icons/new-icons/collections-icons/star-fill.svg?react";
import TerminalIcon from "/assets/outlined-icons/new-icons/collections-icons/terminal-fill.svg?react";
import VideoIcon from "/assets/outlined-icons/new-icons/collections-icons/video-fill.svg?react";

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

const COLLECTION_ICONS = [
    { id: "archive", Component: ArchiveIcon, src: "/assets/outlined-icons/new-icons/collections-icons/archive-fill.svg" },
    { id: "brain", Component: BrainIcon, src: "/assets/outlined-icons/new-icons/collections-icons/brain-fill.svg" },
    { id: "code", Component: CodeIcon, src: "/assets/outlined-icons/new-icons/collections-icons/code-fill.svg" },
    { id: "crown", Component: CrownIcon, src: "/assets/outlined-icons/new-icons/collections-icons/crown-fill.svg" },
    { id: "database", Component: DatabaseIcon, src: "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg" },
    { id: "file-archive", Component: FileArchiveIcon, src: "/assets/outlined-icons/new-icons/collections-icons/file-archive-fill.svg" },
    { id: "folder-lock", Component: FolderLockIcon, src: "/assets/outlined-icons/new-icons/collections-icons/folder-lock-fill.svg" },
    { id: "folder-star", Component: FolderStarIcon, src: "/assets/outlined-icons/new-icons/collections-icons/folder-star-fill.svg" },
    { id: "game", Component: GameIcon, src: "/assets/outlined-icons/new-icons/collections-icons/game-controller-fill.svg" },
    { id: "hard-drive", Component: HardDriveIcon, src: "/assets/outlined-icons/new-icons/collections-icons/hard-drive-fill.svg" },
    { id: "image", Component: ImageIcon, src: "/assets/outlined-icons/new-icons/collections-icons/image-fill.svg" },
    { id: "joystick", Component: JoystickIcon, src: "/assets/outlined-icons/new-icons/collections-icons/joystick-fill.svg" },
    { id: "music", Component: MusicIcon, src: "/assets/outlined-icons/new-icons/collections-icons/music-notes-fill.svg" },
    { id: "star", Component: StarIcon, src: "/assets/outlined-icons/new-icons/collections-icons/star-fill.svg" },
    { id: "terminal", Component: TerminalIcon, src: "/assets/outlined-icons/new-icons/collections-icons/terminal-fill.svg" },
    { id: "video", Component: VideoIcon, src: "/assets/outlined-icons/new-icons/collections-icons/video-fill.svg" },
];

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

    const theme = useAppStore((state) => state.theme);
    const addToCollections = useAppStore((state) => state.addToCollections);

    const isDark = theme === "dark";

    React.useEffect(() => {
        if (open) {
            if (initialData) {
                setLabel(initialData.label);
                setPaths(initialData.paths);

                const matchedIcon = COLLECTION_ICONS.find(i => i.src === initialData.icon);
                if (matchedIcon) setSelectedIconId(matchedIcon.id);
                else setSelectedIconId(COLLECTION_ICONS[0].id);

                setSelectedColor(initialData.color || COLORS[0].value);
            } else {
                resetState();
            }
        }
    }, [open, initialData]);

    if (!open) return null;

    const resetState = () => {
        setLabel("");
        setPaths([]);
        setSelectedIconId(COLLECTION_ICONS[0].id);
        setSelectedColor(COLORS[0].value);
    };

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
        } catch (error) {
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
        <div className={`${styles.overlay} ${isDark ? styles.dark : ""}`} onClick={handleClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <div className={styles.header}>
                    <p className={styles.title}>{initialData ? "Edit Collection" : "New Collection Item"}</p>
                    <div className={styles.closeButton} onClick={handleClose}>
                        <img src="/assets/outlined-icons/close.svg" alt="Close" />
                    </div>
                </div>

                <div className={styles.form}>
                    <div className={styles.section}>
                        <label className={styles.label}>General Information</label>
                        <div className={styles.fieldGroup}>
                            <input
                                className={styles.input}
                                value={label}
                                onChange={(e) => setLabel(e.target.value)}
                                placeholder="Collection name (e.g. Work Projects)"
                                spellCheck={false}
                            />
                        </div>
                        <div className={styles.pathRow}>
                            <button type="button" className={styles.browseButton} onClick={handleBrowse}>
                                <img src="/assets/outlined-icons/folder-open.svg" alt="" />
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
                                            onClick={() => handleRemovePath(p)}
                                            style={{ background: 'transparent', border: 'none', cursor: 'pointer', opacity: 0.6 }}
                                        >
                                            <img src="/assets/outlined-icons/close.svg" alt="remove" width={16} height={16} />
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
                                        onClick={() => setSelectedIconId(id)}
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
                                        onClick={() => setSelectedColor(c.value)}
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