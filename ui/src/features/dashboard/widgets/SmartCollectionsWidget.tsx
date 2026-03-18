import React from "react";
import styles from "../dashboard.module.css";
import { SectionWrapper } from "../components/SectionWrapper";
import DashboardCard from "../components/DashboardCard";

interface WrapperProps {
    id: string;
    onPointerDown?: (e: React.PointerEvent<HTMLDivElement>, id: string) => void;
    isDraggedOver?: boolean;
    isDragging?: boolean;
}

export default function SmartCollectionsWidget(props: WrapperProps) {
    return (
        <SectionWrapper title="Smart Collections" {...props}>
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
