import React from "react";
import styles from "../dashboard.module.css";
import SectionWrapper from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";

export default function DevicesWidget() {
    return (
        <SectionWrapper color="#2196f3" title="Devices">
            <div className={styles.cardsGrid}>
                <DashboardCard
                    title="Home PC"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/new-icons/desktop-tower-fill.svg"
                    status="coming-soon"
                />
            </div>
        </SectionWrapper>
    );
}
