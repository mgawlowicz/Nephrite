import React from "react";
import styles from "./SidebarFooter.module.css";
import type {
    SidebarFooterActionConfig,
} from "../config/sidebarFooterActions";

interface SidebarFooterProps {
    mainActions: SidebarFooterActionConfig[];
    secondaryAction: SidebarFooterActionConfig;
}

export const SidebarFooter: React.FC<SidebarFooterProps> = ({
    mainActions,
    secondaryAction,
}) => {
    return (
        <div className={styles.sidebarFooter}>
            <div>
                {mainActions.map((action) => (
                    <span
                        key={action.id}
                        onClick={action.onClick}
                        role={action.onClick ? "button" : undefined}
                    >
                        <action.Icon />
                    </span>
                ))}
            </div>
            <span
                onClick={secondaryAction.onClick}
                role={secondaryAction.onClick ? "button" : undefined}
            >
                <secondaryAction.Icon />
            </span>
        </div>
    );
};