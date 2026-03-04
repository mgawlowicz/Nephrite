
import React from "react";
import styles from "./DashboardList.module.css";
import { DirectoryEntry } from "../../../../store/types";
import { EntryIcon } from "../../panel/components/EntryIcon";

export interface DashboardListItemProps {
    title: string;
    path?: string;
    icon?: string;
    entry?: DirectoryEntry;
    subtitle?: string;
    status?: "active" | "coming-soon";
    onClick?: (e: React.MouseEvent) => void;
}

export default function DashboardList({ items }: { items: DashboardListItemProps[] }) {
    const hasItems = items.some(item => item.status !== "coming-soon");

    return (
        <div className={styles.list}>
            {hasItems && (
                <div className={styles.listHeader}>
                    <span className={styles.headerName}>Name</span>
                    <span className={styles.headerPath}>Path</span>
                    <span className={styles.headerSubtitle}>Modified</span>
                </div>
            )}
            {items.map((item, i) => {
                const isComingSoon = item.status === "coming-soon";
                return (
                    <div
                        key={i}
                        className={styles.listItem}
                        style={isComingSoon ? { opacity: 0.5, cursor: "not-allowed" } : {}}
                        onClick={isComingSoon ? undefined : (e) => item.onClick?.(e)}
                    >
                        <div className={styles.iconWrapper}>
                            {item.entry ? (
                                <EntryIcon entry={item.entry} />
                            ) : (
                                <img
                                    src={item.icon}
                                    className={styles.icon}
                                    alt=""
                                />
                            )}
                        </div>
                        <span className={styles.listItemName}>{item.title}</span>
                        {item.path && <span className={styles.listItemPath}>{item.path}</span>}
                        {item.subtitle && <span className={styles.cardSub}>{item.subtitle}</span>}
                    </div>
                );
            })}
        </div>
    );
}
