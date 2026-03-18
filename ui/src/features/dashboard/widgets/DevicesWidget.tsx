import React from "react";
import styles from "../dashboard.module.css";
import { SectionWrapper } from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";

interface WrapperProps {
    id: string;
    isDragOverlay?: boolean;
}

export default function DevicesWidget(props: WrapperProps) {
    return (
        <SectionWrapper color="#2196f3" title="Devices" {...props}>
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
