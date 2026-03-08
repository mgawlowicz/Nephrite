import type { MenuItem, CommandContext } from "../commands/types";

// Re-export backend types from the canonical source
export type { DirectoryEntry, DiskInfo, CollectionScanPayload } from "../ipc/types";
import type { DirectoryEntry, DiskInfo } from "../ipc/types";
import type { ConnectionProfile } from "../ipc/types";

// --- Store-only types ---

export interface Tab {
    id: string;
    path: string;
    entries: DirectoryEntry[];
    selected: string[];
}

export interface PanelState {
    path: string;
    entries: DirectoryEntry[];
    selected: string[];
    viewMode: "list" | "grid";
    sortKey: "name" | "type" | "size" | "modified";
    sortDir: "asc" | "desc";
    tabs: Tab[];
    activeTabIndex: number;
    loading: boolean;
    availableSpace: number | null;
    filterQuery: string;
    filterType: string | null;
    isFilterActive: boolean;
    isSortActive: boolean;
    sortGrouped: boolean;
}

export interface CollectionEntry {
    id: string;
    paths: string[];
    label: string;
    icon?: string;
    color?: string;
    is_dir: boolean;
    has_subdirs: boolean;
}

export interface Toast {
    id: string;
    message: string;
    type: "info" | "success" | "error" | "warning";
    timeout?: number;
}

// --- Helpers ---

/** Resolve panelId to the store key. Use everywhere to avoid the copy-pasted ternary. */
export const getPanelKey = (panelId: "left" | "right"): "leftPanel" | "rightPanel" =>
    panelId === "left" ? "leftPanel" : "rightPanel";

export const getOtherPanelKey = (panelId: "left" | "right"): "leftPanel" | "rightPanel" =>
    panelId === "left" ? "rightPanel" : "leftPanel";

// --- Slice interfaces ---

export interface UISlice {
    theme: "light" | "dark";
    isSidebarPinned: boolean;
    clipboardAvailable: boolean;
    clipboardSourceDir: string | null;
    contextMenu: { x: number; y: number; items: MenuItem[]; context: CommandContext } | null;
    showContextMenu: (x: number, y: number, items: MenuItem[], context: CommandContext) => void;
    hideContextMenu: () => void;
    setTheme: (theme: "light" | "dark") => void;
    setSidebarPinned: (pinned: boolean) => void;
    toggleSidebarPinned: () => void;
    setClipboardAvailable: (value: boolean) => void;
    setClipboardSourceDir: (dir: string | null) => void;
    detailsModal: DirectoryEntry | null;
    setDetailsModal: (entry: DirectoryEntry | null) => void;
}

export interface SelectionSlice {
    multiSelectMode: boolean;
    setMultiSelectMode: (value: boolean) => void;
    selectSingle: (panelId: "left" | "right", path: string) => void;
    toggleSelect: (panelId: "left" | "right", path: string) => void;
    selectRange: (panelId: "left" | "right", start: string, end: string, visiblePaths: string[]) => void;
    selectAll: (panelId: "left" | "right") => void;
    clearSelection: (panelId: "left" | "right") => void;
}

export interface PanelSlice {
    leftPanel: PanelState;
    rightPanel: PanelState;
    activePanel: "left" | "right";
    leftEditingPath: string | null;
    rightEditingPath: string | null;
    setViewMode: (panelId: "left" | "right", mode: "list" | "grid") => void;
    setPanel: (panelId: "left" | "right", data: Partial<PanelState>) => void;
    setActivePanel: (panelId: "left" | "right") => void;
    setEditingPath: (panelId: "left" | "right", path: string | null) => void;
    setFilter: (panelId: "left" | "right", query: string) => void;
    setFilterType: (panelId: "left" | "right", type: string | null) => void;
    setFilterActive: (panelId: "left" | "right", active: boolean) => void;
    toggleFilter: (panelId: "left" | "right") => void;
    setSortGrouped: (panelId: "left" | "right", grouped: boolean) => void;
    setSortActive: (panelId: "left" | "right", active: boolean) => void;
    toggleSort: (panelId: "left" | "right") => void;
}

export interface NavigationSlice {
    disks: DiskInfo[];
    directoryTree: Record<string, DirectoryEntry[]>;
    expandedPaths: Record<string, boolean>;
    setDisks: (disks: DiskInfo[]) => void;
    loadDirectoryForTree: (path: string) => Promise<void>;
    togglePathExpanded: (path: string) => void;
    clearTreeForDisk: (mount: string) => void;
    collapseOther: (clickedPath: string) => void;
    collapseBranch: (rootPath: string) => void;
    thumbnailCache: Record<string, string>;
    setThumbnailCache: (path: string, thumb: string) => void;
}

export interface NotificationSlice {
    toasts: Toast[];
    addToast: (message: string, type: Toast["type"], timeout?: number) => void;
    removeToast: (id: string) => void;
}

export interface CollectionSlice {
    collections: CollectionEntry[];
    setCollections: (list: CollectionEntry[]) => void;
    loadCollections: () => Promise<void>;
    addToCollections: (entry: CollectionEntry) => Promise<void>;
    removeFromCollections: (id: string) => Promise<void>;
}

export interface RecentSlice {
    recentItems: DirectoryEntry[];
    loadRecentItems: () => Promise<void>;
    logRecentActivity: (path: string, is_dir: boolean) => Promise<void>;
}

export interface TabSlice {
    addTab: (panelId: "left" | "right", path?: string) => void;
    closeTab: (panelId: "left" | "right", index: number) => void;
    switchTab: (panelId: "left" | "right", index: number) => void;
    moveTab: (panelId: "left" | "right", fromIndex: number, toIndex: number) => void;
}

export interface ConnectionSlice {
    connections: ConnectionProfile[];
    loadConnections: () => Promise<void>;
    addConnection: (profile: ConnectionProfile) => Promise<void>;
    removeConnection: (id: string) => Promise<void>;
}

export interface DashboardModalData {
    type: "drive" | "ftp" | null;
    data: Record<string, unknown> | null;
}

export interface DashboardSlice {
    dashboardModal: DashboardModalData;
    widgetOrder: string[];
    collapsedWidgets: Record<string, boolean>;
    collectionStats: Record<string, CollectionScanStats>;
    scanningCollectionIds: string[];
    setDashboardModal: (type: "drive" | "ftp" | null, data?: Record<string, unknown>) => void;
    setWidgetOrder: (newOrder: string[]) => void;
    toggleWidgetCollapsed: (id: string) => void;
    updateCollectionStats: (id: string, stats: CollectionScanStats) => void;
    setCollectionScanning: (id: string, isScanning: boolean) => void;
}

export interface CollectionScanStats {
    bytes: string;
    files: number;
    folders: number;
}

export interface AppState extends UISlice, SelectionSlice, PanelSlice, NavigationSlice, CollectionSlice, TabSlice, NotificationSlice, ConnectionSlice, DashboardSlice, RecentSlice { }
