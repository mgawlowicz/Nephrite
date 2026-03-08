
export interface DiskInfo {
    name: string;
    mount_point: string;
    short_label: string;
    total_space: number;
    available_space: number;
    removable: boolean;
    file_system: string;
    is_read_only: boolean;
}


export interface DirectoryEntry {
    name: string;
    name_no_ext: string;
    ext: string;
    path: string;
    is_dir: boolean;
    size: number;
    formatted_size: string;
    modified: number;
    formatted_date: string;
    is_system: boolean;
    restricted: boolean;
    has_subdirs: boolean;
}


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

export interface UISlice {
    theme: "light" | "dark";
    isSidebarPinned: boolean;
    clipboardAvailable: boolean;
    clipboardSourceDir: string | null;
    contextMenu: { x: number, y: number, items: import("../commands/types").MenuItem[], context: import("../commands/types").CommandContext } | null;
    showContextMenu: (x: number, y: number, items: import("../commands/types").MenuItem[], context: import("../commands/types").CommandContext) => void;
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

export interface Toast {
    id: string;
    message: string;
    type: "info" | "success" | "error" | "warning";
    timeout?: number;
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

import { ConnectionProfile } from "../ipc/commands";

export interface ConnectionSlice {
    connections: ConnectionProfile[];
    loadConnections: () => Promise<void>;
    addConnection: (profile: ConnectionProfile) => Promise<void>;
    removeConnection: (id: string) => Promise<void>;
}

export interface DashboardSlice {
    dashboardModal: {
        type: "drive" | "ftp" | null;
        data: any;
    };
    widgetOrder: string[];
    collapsedWidgets: Record<string, boolean>;
    collectionStats: Record<string, any>; // Using any for scan payload to simplify
    scanningCollectionIds: string[];
    setDashboardModal: (type: "drive" | "ftp" | null, data?: any) => void;
    setWidgetOrder: (newOrder: string[]) => void;
    toggleWidgetCollapsed: (id: string) => void;
    updateCollectionStats: (id: string, stats: any) => void;
    setCollectionScanning: (id: string, isScanning: boolean) => void;
}

export interface AppState extends UISlice, SelectionSlice, PanelSlice, NavigationSlice, CollectionSlice, TabSlice, NotificationSlice, ConnectionSlice, DashboardSlice, RecentSlice { }
