
import React from "react";
import { useAppStore } from "../../../../store/useAppStore";
import { setClipboard, pasteClipboard, deleteFile, setPanelPath } from "../../../../ipc/commands";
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
import FunnelFillIcon from "/assets/outlined-icons/new-icons/funnel-fill.svg?react";
import GridIcon from "/assets/outlined-icons/grid.svg?react";
import ListIcon from "/assets/outlined-icons/list.svg?react";
import BoxArrowUpIcon from "/assets/outlined-icons/new-icons/box-arrow-up.svg?react";
import BoxArrowDownIcon from "/assets/outlined-icons/new-icons/box-arrow-down.svg?react";
import DotsIcon from "/assets/outlined-icons/new-icons/dots-three.svg?react";
import MagnifyingGlassIcon from "/assets/outlined-icons/magnifying-glass.svg?react";
import CaretDownFillIcon from "/assets/outlined-icons/new-icons/caret-down-fill.svg?react";
import CheckIcon from "/assets/outlined-icons/new-icons/plus.svg?react"; // Using plus as a placeholder if no checkmark, or just text

import { commandRegistry } from "../../../../commands/CommandRegistry";
import type { CommandContext } from "../../../../commands/types";

import { DirectoryEntry } from "../../../../ipc/types";

interface ToolbarProps {
    panelId: string;
    uniqueExtensions: string[];
    entries: DirectoryEntry[];
}

export function Toolbar({ panelId, uniqueExtensions, entries }: ToolbarProps) {
    const [overflowOpen, setOverflowOpen] = React.useState(false);
    const overflowRef = React.useRef<HTMLDivElement>(null);
    const filterRef = React.useRef<HTMLDivElement>(null);
    const sortRef = React.useRef<HTMLDivElement>(null);

    const panel = useAppStore((s) => s.panels[panelId]);
    const currentViewMode = panel?.tabs[panel.activeTabIndex]?.viewMode;
    const clipboardAvailable = useAppStore((s) => s.clipboardAvailable);
    const clipboardSourceDir = useAppStore((s) => s.clipboardSourceDir);

    const buildCtx = (): CommandContext => {
        const target = panel.selected.length === 1
            ? entries.find(e => e.path === panel.selected[0]) ?? null
            : null;
        return { panelId, target, selection: panel.selected };
    };

    const hasRestrictedSelected = panel?.selected?.some((path) => {
        const entry = entries?.find((e) => e.path === path);
        return entry?.restricted;
    }) || false;

    const isVirtualRoot = panel?.path?.startsWith("vfs://collection/") || false;
    const isRestricted = hasRestrictedSelected || isVirtualRoot;
    const canPaste = clipboardAvailable && panel?.path !== "" && panel?.path !== clipboardSourceDir;

    const setViewMode = useAppStore((s) => s.setViewMode);
    const setFilter = useAppStore((s) => s.setFilter);
    const setFilterType = useAppStore((s) => s.setFilterType);
    const toggleFilter = useAppStore((s) => s.toggleFilter);
    const toggleSort = useAppStore((s) => s.toggleSort);
    const setIsSortActive = useAppStore((s) => s.setIsSortActive);
    const setSortGrouped = useAppStore((s) => s.setSortGrouped);
    const setPanel = useAppStore((s) => s.setPanel);

    React.useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (overflowRef.current && !overflowRef.current.contains(e.target as Node)) {
                setOverflowOpen(false);
            }
            if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
                if (panel?.isFilterActive) toggleFilter(panelId);
            }
            if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
                if (panel?.isSortActive) setIsSortActive(panelId, false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [panel?.isFilterActive, panel?.isSortActive, panelId, toggleFilter, setIsSortActive]);

    if (!panel) return null;

    return (
        <>
            <div className={styles.toolbarLeft}>
                <NewButton />
                <div className={styles.divider} />
                <div className={styles.actionButtons}>
                    <button
                        title="cut"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => commandRegistry.execute("fs.cut", buildCtx())}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <ScissorsIcon className={styles.toolbarButtonIconCut} />
                    </button>
                    <button
                        title="copy"
                        className={`${styles.toolbarButton} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => commandRegistry.execute("fs.copy", buildCtx())}
                        disabled={panel.selected.length === 0 || isRestricted}
                    >
                        <CopyIcon className={styles.toolbarButtonIconCopy} />
                    </button>
                    <button
                        title="paste"
                        className={`${styles.toolbarButton} ${!canPaste || isVirtualRoot ? styles.disabled : ""}`}
                        onClick={() => commandRegistry.execute("fs.paste", buildCtx())}
                        disabled={!canPaste || isVirtualRoot}
                    >
                        <PasteIcon className={styles.toolbarButtonIconPaste} />
                    </button>
                    <button
                        title="rename"
                        className={`${styles.toolbarButton} ${styles.hideOnNarrow} ${panel.selected.length !== 1 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => commandRegistry.execute("fs.rename", buildCtx())}
                        disabled={panel.selected.length !== 1 || isRestricted}
                    >
                        <RenameIcon className={styles.toolbarButtonIconRename} />
                    </button>
                    <button
                        title="delete"
                        className={`${styles.toolbarButton} ${styles.hideOnNarrow} ${panel.selected.length === 0 || isRestricted ? styles.disabled : ""}`}
                        onClick={() => commandRegistry.execute("fs.delete", buildCtx())}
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
                            <button onClick={() => { commandRegistry.execute("fs.rename", buildCtx()); setOverflowOpen(false); }} disabled={panel.selected.length !== 1 || isRestricted}>
                                <RenameIcon className={styles.menuIconStroke} /> Rename
                            </button>
                            <button onClick={() => { commandRegistry.execute("fs.delete", buildCtx()); setOverflowOpen(false); }} disabled={panel.selected.length === 0 || isRestricted}>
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
                <div className={styles.filterContainer} ref={filterRef}>
                    <button
                        title="filter"
                        className={`${styles.toolButton} ${panel.filterType ? styles.toolButtonActive : ""}`}
                        onClick={() => toggleFilter(panelId)}
                    >
                        {panel.filterType ? (
                            <FunnelFillIcon className={styles.toolButtonIconActive} />
                        ) : (
                            <FunnelIcon className={styles.toolButtonIcon} />
                        )}
                        <span>{panel.filterType ? (panel.filterType.startsWith('.') ? panel.filterType : panel.filterType.charAt(0).toUpperCase() + panel.filterType.slice(1)) : "Filter"}</span>
                    </button>

                    {panel.isFilterActive && (
                        <div className={styles.filterMenu}>
                            <div className={styles.filterSearchWrapper}>
                                <MagnifyingGlassIcon className={styles.filterSearchIcon} />
                                <input
                                    autoFocus
                                    type="text"
                                    placeholder="Search extensions..."
                                    className={styles.filterSearchInput}
                                    value={panel.filterQuery}
                                    onChange={(e) => setFilter(panelId, e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === "Escape") toggleFilter(panelId);
                                    }}
                                />
                            </div>
                            <div className={styles.filterList}>
                                <button
                                    className={`${styles.filterOption} ${panel.filterType === null ? styles.filterOptionActive : ""}`}
                                    onClick={() => { setFilterType(panelId, null); toggleFilter(panelId); }}
                                >
                                    All files
                                </button>
                                <button
                                    className={`${styles.filterOption} ${panel.filterType === "folders" ? styles.filterOptionActive : ""}`}
                                    onClick={() => { setFilterType(panelId, "folders"); toggleFilter(panelId); }}
                                >
                                    Folders
                                </button>
                                <button
                                    className={`${styles.filterOption} ${panel.filterType === "files" ? styles.filterOptionActive : ""}`}
                                    onClick={() => { setFilterType(panelId, "files"); toggleFilter(panelId); }}
                                >
                                    Files (plain)
                                </button>

                                {uniqueExtensions.filter(ext => ext.toLowerCase().includes(panel.filterQuery.toLowerCase())).length > 0 && (
                                    <div className={styles.menuDivider} />
                                )}

                                {uniqueExtensions
                                    .filter(ext => ext.toLowerCase().includes(panel.filterQuery.toLowerCase()))
                                    .map(ext => (
                                        <button
                                            key={ext}
                                            className={`${styles.filterOption} ${panel.filterType === ext ? styles.filterOptionActive : ""}`}
                                            onClick={() => { setFilterType(panelId, ext); toggleFilter(panelId); }}
                                        >
                                            {ext}
                                        </button>
                                    ))
                                }
                            </div>
                        </div>
                    )}
                </div>

                <div className={styles.sortContainer} ref={sortRef}>
                    <button
                        title="sort"
                        className={`${styles.toolButton} ${panel.isSortActive ? styles.toolButtonActive : ""}`}
                        onClick={() => toggleSort(panelId)}
                    >
                        <SortIcon className={panel.isSortActive ? styles.toolButtonIconActive : styles.toolButtonIcon} />
                        <span>Sort</span>
                    </button>

                    {panel.isSortActive && (
                        <div className={styles.sortMenu}>
                            <div className={styles.sortList}>
                                {(['name', 'size', 'modified', 'type'] as const).map((key) => (
                                    <button
                                        key={key}
                                        className={`${styles.filterOption} ${panel.sortKey === key ? styles.filterOptionActive : ""}`}
                                        onClick={async () => {
                                            const newDir = panel.sortKey === key ? (panel.sortDir === "asc" ? "desc" : "asc") : "asc";
                                            setPanel(panelId, { sortKey: key, sortDir: newDir });
                                            if (panel.path) await setPanelPath(panelId, panel.path, key, newDir, panel.sortGrouped);
                                        }}
                                    >
                                        <span style={{ flex: 1 }}>{key.charAt(0).toUpperCase() + key.slice(1)}</span>
                                        {panel.sortKey === key && (
                                            <CaretDownFillIcon
                                                style={{
                                                    transform: panel.sortDir === 'asc' ? 'rotate(180deg)' : 'none',
                                                    width: '12px',
                                                    height: '14px',
                                                    fill: 'currentColor'
                                                }}
                                            />
                                        )}
                                    </button>
                                ))}

                                <div className={styles.menuDivider} />
                                {(['asc', 'desc'] as const).map((dir) => (
                                    <button
                                        key={dir}
                                        className={`${styles.filterOption} ${panel.sortDir === dir ? styles.filterOptionActive : ""}`}
                                        onClick={async () => {
                                            setPanel(panelId, { sortDir: dir });
                                            if (panel.path) await setPanelPath(panelId, panel.path, panel.sortKey, dir, panel.sortGrouped);
                                        }}
                                    >
                                        {dir === 'asc' ? 'Ascending' : 'Descending'}
                                    </button>
                                ))}

                                <div className={styles.menuDivider} />
                                <button
                                    className={`${styles.filterOption} ${panel.sortGrouped ? styles.filterOptionActive : ""}`}
                                    onClick={async () => {
                                        const newVal = !panel.sortGrouped;
                                        setSortGrouped(panelId, newVal);
                                        if (panel.path) await setPanelPath(panelId, panel.path, panel.sortKey, panel.sortDir, newVal);
                                    }}
                                >
                                    <span style={{ flex: 1 }}>Folders first</span>
                                    {panel.sortGrouped && <div className={styles.toggleDotActive} />}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div className={styles.divider} />

                <div className={styles.viewSwitcher}>
                    <button
                        title="list view"
                        className={`${styles.viewButton} ${currentViewMode === "list" ? styles.viewButtonActive : ""}`}
                        onClick={() => setViewMode(panelId, "list")}
                    >
                        <ListIcon className={styles.toolButtonIcon} />
                    </button>
                    <button
                        title="grid view"
                        className={`${styles.viewButton} ${currentViewMode === "grid" ? styles.viewButtonActive : ""}`}
                        onClick={() => setViewMode(panelId, "grid")}
                    >
                        <GridIcon className={styles.toolButtonIcon} />
                    </button>
                </div>
            </div>
        </>
    );
}

