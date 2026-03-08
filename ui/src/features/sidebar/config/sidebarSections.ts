// sidebar/config/sidebarSections.ts
import type { ComponentType } from "react";
import { Local } from "../sections/local/Local";
import { Collections } from "../sections/collections/Collections";

export type SidebarSectionId = "local" | "cloud" | "collections";

export interface SidebarSectionConfig {
    id: SidebarSectionId;
    component: ComponentType;
}

export const sidebarSections: SidebarSectionConfig[] = [
    {
        id: "collections",
        component: Collections,
    },
    {
        id: "local",
        component: Local,
    },

    // w przyszłości:
    // { id: "cloud", component: Cloud },
];