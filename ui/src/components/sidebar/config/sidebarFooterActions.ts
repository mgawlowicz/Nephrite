export type SidebarFooterActionId = "settings" | "automations" | "reportBug";

export interface SidebarFooterActionConfig {
    id: SidebarFooterActionId;
    iconSrc: string;
    alt: string;
    // na razie opcjonalny, bo możesz jeszcze nie mieć logiki kliknięć
    onClick?: () => void;
}

export const sidebarFooterActionsMain: SidebarFooterActionConfig[] = [
    {
        id: "settings",
        iconSrc: "../assets/outlined-icons/gear-six.svg",
        alt: "Settings",
    },
    {
        id: "automations",
        iconSrc: "../assets/outlined-icons/git-diff.svg",
        alt: "Automations",
    },
];

export const sidebarFooterActionSecondary: SidebarFooterActionConfig = {
    id: "reportBug",
    iconSrc: "../assets/outlined-icons/bug-beetle.svg",
    alt: "Report a bug",
};