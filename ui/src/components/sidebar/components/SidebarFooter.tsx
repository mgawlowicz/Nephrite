import React from "react";
import styles from "./SidebarFooter.module.css";
import type {
    SidebarFooterActionConfig,
} from "../config/sidebarFooterActions";

interface SidebarFooterProps {
    theme: "dark" | "light";
    mainActions: SidebarFooterActionConfig[];
    secondaryAction: SidebarFooterActionConfig;
}

export const SidebarFooter: React.FC<SidebarFooterProps> = ({
    theme,
    mainActions,
    secondaryAction,
}) => {
    const themeClass = theme === "dark" ? styles.dark : styles.light;

    return (
        <div className={`${styles.sidebarFooter} ${themeClass}`}>
            <div>
                {mainActions.map((action) => (
                    <span
                        key={action.id}
                        onClick={action.onClick}
                        role={action.onClick ? "button" : undefined}
                    >
                        <img src={action.iconSrc} alt={action.alt} />
                    </span>
                ))}
            </div>
            <span
                onClick={secondaryAction.onClick}
                role={secondaryAction.onClick ? "button" : undefined}
            >
                <img src={secondaryAction.iconSrc} alt={secondaryAction.alt} />
            </span>
        </div>
    );
};