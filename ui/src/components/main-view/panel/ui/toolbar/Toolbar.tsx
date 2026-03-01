
import React from "react";
import { useAppStore } from "../../../../../store/useAppStore";
import { setClipboard, pasteClipboard, deleteFile } from "../../../../../ipc/commands";
import styles from "./toolbar.module.css";
import { NewButton } from "./new-button/NewButton";
// SVGR Icons
import ScissorsIcon from "/assets/outlined-icons/scissors.svg?react";
import CopyIcon from "/assets/outlined-icons/copy.svg?react";
import PasteIcon from "/assets/outlined-icons/paste.svg?react";
import RenameIcon from "/assets/outlined-icons/rename.svg?react";
import TrashIcon from "/assets/outlined-icons/trash-simple.svg?react";
import SortIcon from "/assets/outlined-icons/arrows-down-up.svg?react";

import { useFileSystemOperations } from "../../hooks/useFileSystemOperations";

interface ToolbarProps {
    panelId: "left" | "right";
}

export function Toolbar({ panelId }: ToolbarProps) {
    const {
        panel,
        handleCopy,
        handleCut,
        handlePaste,
        handleRename,
        handleDelete,
        hasRestrictedSelected,
        canPaste
    } = useFileSystemOperations(panelId);

    const isVirtualRoot = panel.path.startsWith("vfs://collection/");
    const isRestricted = hasRestrictedSelected || isVirtualRoot;

    return (
        <>
            <div className={styles.toolbarLeft}>
                <NewButton />
                <div className={styles.actionButtons}>
                    <button
                        title="cut"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => handleCut()}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <ScissorsIcon className={styles.toolbarButtonIconCut} />
                    </button>
                    <button
                        title="copy"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => handleCopy()}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <CopyIcon className={styles.toolbarButtonIconCopy} />
                    </button>
                    <button
                        title="paste"
                        className={`${styles.toolbarButton} ${!canPaste || isVirtualRoot ? styles.disabled : ""}`}
                        onClick={() => handlePaste()}
                        disabled={!canPaste || isVirtualRoot}
                    >
                        <PasteIcon className={styles.toolbarButtonIconPaste} />
                    </button>
                    <button
                        title="rename"
                        className={`${styles.toolbarButton} ${panel.selected.length !== 1 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => handleRename()}
                        disabled={panel.selected.length !== 1 || isRestricted}
                    >
                        <RenameIcon className={styles.toolbarButtonIconRename} />
                    </button>
                    <button
                        title="delete"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => handleDelete()}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <TrashIcon className={styles.toolbarButtonIconDelete} />
                    </button>
                </div>
            </div>
            <div>
                <button
                    title="sort"
                    className={styles.sortButton}
                >
                    <SortIcon className={styles.sortButtonIcon} />
                    <span>Sort</span>
                </button>
            </div>
        </>
    );
}

