import GearIcon from "/assets/outlined-icons/gear-six.svg?react";
import GitDiffIcon from "/assets/outlined-icons/git-diff.svg?react";
import BugIcon from "/assets/outlined-icons/bug-beetle.svg?react";

export type SidebarFooterActionId = "settings" | "automations" | "reportBug";

export interface SidebarFooterActionConfig {
    id: SidebarFooterActionId;
    Icon: React.FC<React.SVGProps<SVGSVGElement>>;
    // na razie opcjonalny, bo możesz jeszcze nie mieć logiki kliknięć
    onClick?: () => void;
}

export const sidebarFooterActionsMain: SidebarFooterActionConfig[] = [
    {
        id: "settings",
        Icon: GearIcon,
    },
    {
        id: "automations",
        Icon: GitDiffIcon,
    },
];

export const sidebarFooterActionSecondary: SidebarFooterActionConfig = {
    id: "reportBug",
    Icon: BugIcon,
};