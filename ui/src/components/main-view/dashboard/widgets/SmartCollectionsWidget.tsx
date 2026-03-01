import React from "react";
import styles from "../dashboard.module.css";
import SectionWrapper from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";

export default function SmartCollectionsWidget() {
    return (
        <SectionWrapper title="Smart Collections">
            <div className={styles.cardsGrid}>
                <DashboardCard
                    title="Large Videos"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/new-icons/collections-icons/video-fill.svg"
                    status="coming-soon"
                />
                <DashboardCard
                    title="Recent Images"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/new-icons/collections-icons/image-fill.svg"
                    status="coming-soon"
                />
                <DashboardCard
                    title="Duplicates"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/copy.svg"
                    status="coming-soon"
                />
            </div>
        </SectionWrapper>
    );
}
