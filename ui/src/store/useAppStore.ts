
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { AppState } from "./types";
import { createUISlice } from "./slices/uiSlice";
import { createSelectionSlice } from "./slices/selectionSlice";
import { createPanelSlice } from "./slices/panelSlice";
import { createNavigationSlice } from "./slices/navigationSlice";
import { createCollectionSlice } from "./slices/collectionSlice";
import { createTabSlice } from "./slices/tabSlice";
import { createNotificationSlice } from "./slices/notificationSlice";
import { createConnectionSlice } from "./slices/connectionSlice";
import { createDashboardSlice } from "./slices/dashboardSlice";
import { createRecentSlice } from "./slices/recentSlice";

// Re-export types for backward compatibility
export type {
  DirectoryEntry,
  DiskInfo,
} from "../ipc/types";

export type {
  Tab,
  PanelState,
  CollectionEntry,
  AppState,
  Toast
} from "./types";

export const useAppStore = create<AppState>()(
  persist(
    (set, get, api) => ({
      ...createUISlice(set, get, api),
      ...createSelectionSlice(set, get, api),
      ...createPanelSlice(set, get, api),
      ...createNavigationSlice(set, get, api),
      ...createCollectionSlice(set, get, api),
      ...createTabSlice(set, get, api),
      ...createNotificationSlice(set, get, api),
      ...createConnectionSlice(set, get, api),
      ...createDashboardSlice(set, get, api),
      ...createRecentSlice(set, get, api),
    }),
    {
      name: "flux-commander-storage",
      partialize: (state) => ({
        theme: state.theme,
        isSidebarPinned: state.isSidebarPinned,
        widgetOrder: state.widgetOrder,
        collapsedWidgets: state.collapsedWidgets,
      }),
    }
  )
);
