import React, { useState } from "react";
import styles from "./SectionWrapper.module.css";

interface SectionWrapperProps {
    color?: string;
    title: string;
    defaultCollapsed?: boolean;
    children: React.ReactNode;
    flex?: number;
}

export default function SectionWrapper({ color, title, defaultCollapsed = false, children, flex }: SectionWrapperProps) {
    const [collapsed, setCollapsed] = useState(defaultCollapsed);

    return (
        <div className={styles.section} style={flex ? { flex } : undefined}>
            <div className={styles.sectionHeader}>
                {color && <div className={styles.sectionHeaderIcon} style={{ backgroundColor: color }} />}
                <span
                    className={styles.sectionHeaderLabel}
                    onClick={() => setCollapsed(!collapsed)}
                >
                    {title}
                </span>
                <div className={styles.sectionHeaderActions}>
                    <div className={styles.dragHandle} />
                    <button
                        className={styles.chevronBtn}
                        onClick={() => setCollapsed(!collapsed)}
                        title={collapsed ? "Expand" : "Collapse"}
                    >
                        <div className={`${styles.chevronIcon} ${collapsed ? styles.rotated : ""}`} />
                    </button>
                </div>
            </div>
            <div className={`${styles.sectionContent} ${collapsed ? styles.hidden : ""}`}>
                <div className={styles.sectionContentInner}>
                    {children}
                </div>
            </div>
        </div>
    );
}
