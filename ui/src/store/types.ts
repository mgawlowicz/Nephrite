import type { AddCollectionItemInput, CollectionEntry, DirectoryEntry, DiskInfo, ConnectionProfile } from "../ipc/types";
import type { MenuItem, CommandContext } from "../commands/types";

// --- Base Types ---

export interface Tab {
    id: string;
    path: string;
    selected: string[];
    viewMode: "list" | "grid" | "quick-view";
    isTransient?: boolean;
}

export interface PanelState {
    path: string;
    selected: string[];
    previewingFilePath?: string | null;
    sortKey: "name" | "type" | "size" | "modified" | "owner" | "permissions" | "created";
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
    lastSequenceId: number;
}

export type { CollectionEntry };

export interface Toast {
    id: string;
    message: string;
    type: "info" | "success" | "error" | "warning";
    timeout?: number;
}



export interface CollectionScanStats {
    bytes: string;
    files: number;
    folders: number;
}



// --- Slice Interfaces ---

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
    detailsModal: DirectoryEntry | DiskInfo | null;
    setDetailsModal: (entry: DirectoryEntry | DiskInfo | null) => void;
    quickLookEntry: DirectoryEntry | null;
    setQuickLookEntry: (entry: DirectoryEntry | null) => void;
}

export interface SelectionSlice {
    multiSelectMode: boolean;
    setMultiSelectMode: (value: boolean) => void;
    selectSingle: (panelId: string, path: string) => void;
    toggleSelect: (panelId: string, path: string) => void;
    selectRange: (panelId: string, start: string, end: string, visiblePaths: string[]) => void;
    selectAll: (panelId: string, allPaths: string[]) => void;
    clearSelection: (panelId: string) => void;
}

export interface PanelSlice {
    panels: Record<string, PanelState>;
    layout: string[];
    activePanel: string;
    editingPaths: Record<string, string | null>;
    setViewMode: (panelId: string, mode: "list" | "grid" | "quick-view") => void;
    setPanel: (panelId: string, data: Partial<PanelState>) => void;
    setActivePanel: (panelId: string) => void;
    setEditingPath: (panelId: string, path: string | null) => void;
    setFilter: (panelId: string, query: string) => void;
    setFilterType: (panelId: string, type: string | null) => void;
    setIsFilterActive: (panelId: string, active: boolean) => void;
    toggleFilter: (panelId: string) => void;
    setSortGrouped: (panelId: string, grouped: boolean) => void;
    setIsSortActive: (panelId: string, active: boolean) => void;
    toggleSort: (panelId: string) => void;
    splitPanel: (panelId: string) => void;
    closePanel: (panelId: string) => void;
    moveTabToNewPanel: (srcPanelId: string, srcIndex: number, position: 'left' | 'right') => void;
}

export interface NavigationSlice {
    disks: DiskInfo[];
    expandedPaths: Record<string, boolean>;
    setDisks: (disks: DiskInfo[]) => void;
    togglePathExpanded: (path: string) => void;
    clearTreeForDisk: (mount: string) => void;
    collapseOther: (clickedPath: string) => void;
    collapseBranch: (rootPath: string) => void;
    thumbnailCache: Record<string, string>;
    thumbnailCacheOrder: string[];
    setThumbnailCache: (path: string, thumb: string) => void;
    clearThumbnailCache: () => void;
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
    addItemsToCollection: (collectionId: string, items: AddCollectionItemInput[]) => Promise<void>;
    removeItemFromCollection: (collectionId: string, uri: string) => Promise<void>;
}

export interface RecentSlice {
    recentItems: DirectoryEntry[];
    loadRecentItems: () => Promise<void>;
    logRecentActivity: (path: string, is_dir: boolean) => Promise<void>;
}

export interface TabSlice {
    addTab: (panelId: string, path?: string, isTransient?: boolean) => void;
    closeTab: (panelId: string, index: number) => void;
    switchTab: (panelId: string, index: number) => void;
    moveTab: (panelId: string, fromIndex: number, toIndex: number) => void;
    moveTabToPanel: (srcPanelId: string, destPanelId: string, srcIndex: number, destIndex: number) => void;
}

export interface ConnectionSlice {
    connections: ConnectionProfile[];
    loadConnections: () => Promise<void>;
    addConnection: (profile: ConnectionProfile) => Promise<void>;
    removeConnection: (id: string) => Promise<void>;
}

export interface DashboardSlice {

    widgetOrder: string[];
    collapsedWidgets: Record<string, boolean>;
    collectionStats: Record<string, CollectionScanStats>;
    scanningCollectionIds: string[];

    setWidgetOrder: (newOrder: string[]) => void;
    toggleWidgetCollapsed: (id: string) => void;
    updateCollectionStats: (id: string, stats: CollectionScanStats) => void;
    setCollectionScanning: (id: string, isScanning: boolean) => void;
}

// --- Root State ---

export interface AppState extends
    UISlice,
    SelectionSlice,
    PanelSlice,
    NavigationSlice,
    CollectionSlice,
    TabSlice,
    NotificationSlice,
    ConnectionSlice,
    DashboardSlice,
    RecentSlice { }

// --- Helpers ---

// --- Selectors ---

export const getPanel = (state: AppState, panelId: string): PanelState => state.panels[panelId];

export const getOtherPanelId = (state: AppState, panelId: string): string => {
    const allIds = state.layout;
    if (allIds.length <= 1) return panelId;
    const idx = allIds.indexOf(panelId);
    if (idx === -1) return allIds[0];
    return allIds[(idx + 1) % allIds.length];
};



export interface NavigationOptions {
    isMeta?: boolean;
}

