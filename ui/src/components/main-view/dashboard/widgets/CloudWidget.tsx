import React from "react";
import styles from "../dashboard.module.css";
import SectionWrapper from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";

export default function CloudWidget() {
    return (
        <SectionWrapper color="#00bcd4" title="Cloud">
            <div className={styles.cardsGrid}>
                <DashboardCard
                    title="Google Drive"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/new-icons/google-drive-logo-fill.svg"
                    status="coming-soon"
                />
                <DashboardCard
                    title="Amazon S3"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/new-icons/amazon-logo-fill.svg"
                    status="coming-soon"
                />
                <DashboardCard
                    title="WebDAV"
                    subtitle="Coming soon"
                    icon="/assets/outlined-icons/new-icons/cloud-fill.svg"
                    status="coming-soon"
                />
            </div>
        </SectionWrapper>
    );
}
