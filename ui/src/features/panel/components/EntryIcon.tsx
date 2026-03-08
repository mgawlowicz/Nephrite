
import React from "react";
import { useAppStore } from "../../../store/useAppStore";
import { DirectoryEntry } from "../../../ipc/types";
import { AppState } from "../../../store/types";
import baseStyles from "../panel.module.css";
import listStyles from "../views/ListView.module.css";
import gridStyles from "../views/GridView.module.css";
import { getThumbnail } from "../../../ipc/commands";
import { convertFileSrc } from "@tauri-apps/api/core";
import FolderFillIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import FolderLockFillIcon from "/assets/outlined-icons/new-icons/folder-lock-fill.svg?react";
import FileFillIcon from "/assets/outlined-icons/new-icons/file-fill.svg?react";
import FileTextIcon from "/assets/outlined-icons/new-icons/file-text-fill.svg?react";
import HardDriveFillIcon from "/assets/outlined-icons/new-icons/hard-drive-fill.svg?react";
import CloudFillIcon from "/assets/outlined-icons/new-icons/cloud-fill.svg?react";

interface EntryIconProps {
    entry: DirectoryEntry;
    variant?: "small" | "large";
    isScrolling?: boolean;
}

export const EntryIcon = React.memo(({ entry, variant = "small", isScrolling = false }: EntryIconProps) => {
    const cachedThumbnail = useAppStore((state: AppState) => state.thumbnailCache[entry.path]);
    const setThumbnailCache = useAppStore((state: AppState) => state.setThumbnailCache);
    const [localThumbnail, setLocalThumbnail] = React.useState<string | null>(null);

    const thumbnail = cachedThumbnail || localThumbnail;

    React.useEffect(() => {
        if (cachedThumbnail || isScrolling) return;

        let isMounted = true;
        let timeoutId: ReturnType<typeof setTimeout> | null = null;
        const ext = (entry.ext || "").toLowerCase();
        const supportsThumbnail = ["png", "jpg", "jpeg", "gif", "webp", "ico", "bmp", "tiff", "tga", "dds", "svg"].includes(ext);

        if (!entry.is_dir && supportsThumbnail) {
            timeoutId = setTimeout(() => {
                getThumbnail(entry.path, 128)
                    .then((thumbPath: string) => {
                        if (isMounted) {
                            setLocalThumbnail(thumbPath);
                            setThumbnailCache(entry.path, thumbPath);
                        }
                    })
                    .catch((err: unknown) => {
                        if (!String(err).includes("unsupported")) {
                            console.warn("Thumbnail error for:", entry.path, err);
                        }
                    });
            }, 150);
        }
        return () => {
            isMounted = false;
            if (timeoutId) clearTimeout(timeoutId);
        };
    }, [entry.path, entry.is_dir, entry.ext, cachedThumbnail, setThumbnailCache, isScrolling]);

    if (entry.is_dir) {
        const iconClass = variant === "large" ? gridStyles.gridFolderIcon : listStyles.folderIcon;
        const pathLower = entry.path.toLowerCase();

        // 1. Highest Priority: Disks / Network Roots
        const isDiskRoot = pathLower.endsWith(":\\") ||
            pathLower.endsWith(":/") ||
            pathLower === "/" ||
            (pathLower.startsWith("local://") && !pathLower.includes("/", 10)) ||
            (pathLower.length === 2 && pathLower.endsWith(":")) ||
            (pathLower.length === 3 && pathLower.endsWith(":\\")) ||
            (pathLower.length === 3 && pathLower.endsWith(":/"));

        if (isDiskRoot) {
            return <HardDriveFillIcon className={iconClass} style={{ fill: "var(--dash-text-dim)" }} />;
        }

        if (entry.ext === "collection") {
            // For virtual collections, use a purple-ish theme or a specific icon
            return <FolderFillIcon className={iconClass} style={{ fill: "#b86dff" }} />;
        }

        if (entry.path.includes("://") && !entry.path.startsWith("local://")) {
            return <CloudFillIcon className={iconClass} style={{ fill: "#61afef" }} />;
        }

        // 2. Secondary: System / Restricted
        // Zgodnie z wytycznymi: Czerwony folder z kłódką dla systemowych
        if (entry.is_system) {
            return <FolderLockFillIcon style={{ fill: "#BE4545" }} className={iconClass} />;
        }
        // Żółty dla restricted (brak uprawnień)
        if (entry.restricted) {
            return <FolderFillIcon style={{ fill: "#cd6a2c" }} className={iconClass} />;
        }

        // 3. Default
        return <FolderFillIcon className={iconClass} />;
    }

    if (thumbnail) {
        return (
            <img
                src={convertFileSrc(thumbnail)}
                alt="thumbnail"
                className={variant === "large" ? gridStyles.gridThumbnail : gridStyles.smallThumbnail}
            />
        );
    }

    const ext = (entry.ext || "").toLowerCase();
    const iconClass = variant === "large" ? gridStyles.gridFileIcon : listStyles.fileIcon;

    const colorMap: Record<string, string> = {
        exe: "#e06c75", bat: "#e06c75", cmd: "#e06c75", sh: "#e06c75", ps1: "#e06c75", msix: "#e06c75", msi: "#e06c75",
        zip: "#e5c07b", rar: "#e5c07b", "7z": "#e5c07b", tar: "#e5c07b", gz: "#e5c07b", bz2: "#e5c07b",
        png: "#d19a66", jpg: "#d19a66", jpeg: "#d19a66", gif: "#d19a66", svg: "#d19a66", webp: "#d19a66", ico: "#d19a66",
        txt: "#61afef", md: "#61afef", pdf: "#61afef", doc: "#61afef", docx: "#61afef", xls: "#61afef", xlsx: "#61afef",
        rtf: "#61afef", log: "#61afef",
        js: "#98c379", ts: "#98c379", jsx: "#98c379", tsx: "#98c379", py: "#98c379", rs: "#98c379", go: "#98c379",
        html: "#98c379", htm: "#98c379", css: "#98c379", scss: "#98c379", json: "#98c379", yaml: "#98c379", yml: "#98c379",
        c: "#98c379", cpp: "#98c379", h: "#98c379", hpp: "#98c379", cs: "#98c379", java: "#98c379", php: "#98c379",
        mp3: "#c678dd", flac: "#c678dd", wav: "#c678dd", m4a: "#c678dd", ogg: "#c678dd",
        mp4: "#c678dd", mkv: "#c678dd", avi: "#c678dd", mov: "#c678dd", webm: "#c678dd",
    };

    const color = colorMap[ext] || "var(--panel-icon)";
    if (entry.is_system) {
        return <FileFillIcon style={{ fill: "#BE4545" }} className={iconClass} />;
    }
    if (entry.restricted) {
        return <FileFillIcon style={{ fill: "#e5c07b" }} className={iconClass} />;
    }
    return <FileTextIcon className={iconClass} style={{ fill: color }} />;
});
