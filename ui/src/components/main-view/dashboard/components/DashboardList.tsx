
import React from "react";
import styles from "./DashboardList.module.css";

export interface DashboardListItemProps {
    title: string;
    path?: string;
    icon: string;
    subtitle?: string;
    status?: "active" | "coming-soon";
    onClick?: () => void;
}

export default function DashboardList({ items }: { items: DashboardListItemProps[] }) {
    return (
        <div className={styles.list}>
            {items.map((item, i) => {
                const isComingSoon = item.status === "coming-soon";
                return (
                    <div
                        key={i}
                        className={styles.listItem}
                        style={isComingSoon ? { opacity: 0.5, cursor: "not-allowed" } : {}}
                        onClick={isComingSoon ? undefined : item.onClick}
                    >
                        <img
                            src={item.icon}
                            className={styles.icon}
                            alt=""
                        />
                        <span className={styles.listItemName}>{item.title}</span>
                        {item.path && <span className={styles.listItemPath}>{item.path}</span>}
                        {item.subtitle && <span className={styles.cardSub}>{item.subtitle}</span>}
                    </div>
                );
            })}
        </div>
    );
}
