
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
import FunnelIcon from "/assets/outlined-icons/new-icons/funnel.svg?react";
import GridIcon from "/assets/outlined-icons/grid.svg?react";
import ListIcon from "/assets/outlined-icons/list.svg?react";
import BoxArrowUpIcon from "/assets/outlined-icons/new-icons/box-arrow-up.svg?react";
import BoxArrowDownIcon from "/assets/outlined-icons/new-icons/box-arrow-down.svg?react";
import DotsIcon from "/assets/outlined-icons/new-icons/dots-three.svg?react";

import { useFileSystemOperations } from "../../hooks/useFileSystemOperations";

interface ToolbarProps {
    panelId: "left" | "right";
}

export function Toolbar({ panelId }: ToolbarProps) {
    const [overflowOpen, setOverflowOpen] = React.useState(false);
    const overflowRef = React.useRef<HTMLDivElement>(null);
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

    const setViewMode = useAppStore((s) => s.setViewMode);

    const isVirtualRoot = panel.path.startsWith("vfs://collection/");
    const isRestricted = hasRestrictedSelected || isVirtualRoot;

    React.useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
                setOverflowOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <>
            <div className={styles.toolbarLeft}>
                <NewButton />
                <div className={styles.divider} />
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
                        className={`${styles.toolbarButton} ${styles.hideOnNarrow} ${panel.selected.length !== 1 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => handleRename()}
                        disabled={panel.selected.length !== 1 || isRestricted}
                    >
                        <RenameIcon className={styles.toolbarButtonIconRename} />
                    </button>
                    <button
                        title="delete"
                        className={`${styles.toolbarButton} ${styles.hideOnNarrow} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => handleDelete()}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <TrashIcon className={styles.toolbarButtonIconDelete} />
                    </button>
                </div>
                <div className={`${styles.divider} ${styles.hideOnNarrow}`} />
                <div className={`${styles.actionButtons} ${styles.hideOnNarrow}`}>
                    <button
                        title="create archive"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <BoxArrowDownIcon className={styles.toolbarButtonIconArchive} />
                    </button>
                    <button
                        title="extract archive"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <BoxArrowUpIcon className={styles.toolbarButtonIconArchive} />
                    </button>
                </div>

                <div className={`${styles.divider} ${styles.showOnlyOnNarrow}`} />

                <div className={styles.overflowWrapper} ref={overflowRef}>
                    <button
                        className={`${styles.toolbarButton} ${styles.showOnlyOnNarrow}`}
                        onClick={() => setOverflowOpen(!overflowOpen)}
                        title="More actions"
                    >
                        <DotsIcon className={styles.toolButtonIcon} />
                    </button>

                    {overflowOpen && (
                        <div className={styles.overflowMenu}>
                            <button onClick={() => { handleRename(); setOverflowOpen(false); }} disabled={panel.selected.length !== 1 || isRestricted}>
                                <RenameIcon className={styles.menuIconStroke} /> Rename
                            </button>
                            <button onClick={() => { handleDelete(); setOverflowOpen(false); }} disabled={panel.selected.length === 0 || isRestricted}>
                                <TrashIcon className={styles.menuIconFill} /> Delete
                            </button>
                            <div className={styles.menuDivider} />
                            <button onClick={() => setOverflowOpen(false)} disabled={panel.selected.length === 0 || isRestricted}>
                                <BoxArrowDownIcon className={styles.menuIconFill} /> Create archive
                            </button>
                            <button onClick={() => setOverflowOpen(false)} disabled={panel.selected.length === 0 || isRestricted}>
                                <BoxArrowUpIcon className={styles.menuIconFill} /> Extract archive
                            </button>
                        </div>
                    )}
                </div>
            </div>
            <div className={styles.toolbarRight}>
                <button
                    title="filter"
                    className={styles.toolButton}
                >
                    <FunnelIcon className={styles.toolButtonIcon} />
                    <span>Filter</span>
                </button>
                <button
                    title="sort"
                    className={styles.toolButton}
                >
                    <SortIcon className={styles.toolButtonIcon} />
                    <span>Sort</span>
                </button>

                <div className={styles.divider} />

                <div className={styles.viewSwitcher}>
                    <button
                        title="list view"
                        className={`${styles.viewButton} ${panel.viewMode === "list" ? styles.viewButtonActive : ""}`}
                        onClick={() => setViewMode(panelId, "list")}
                    >
                        <ListIcon className={styles.toolButtonIcon} />
                    </button>
                    <button
                        title="grid view"
                        className={`${styles.viewButton} ${panel.viewMode === "grid" ? styles.viewButtonActive : ""}`}
                        onClick={() => setViewMode(panelId, "grid")}
                    >
                        <GridIcon className={styles.toolButtonIcon} />
                    </button>
                </div>
            </div>
        </>
    );
}

