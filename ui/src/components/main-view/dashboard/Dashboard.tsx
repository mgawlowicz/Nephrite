import React from "react";
import styles from "./dashboard.module.css";
import { useAppStore } from "../../../store/useAppStore";
import DrivesWidget from "./widgets/DrivesWidget";
import SmartCollectionsWidget from "./widgets/SmartCollectionsWidget";
import RecentWidget from "./widgets/RecentWidget";
import CollectionsWidget from "./widgets/CollectionsWidget";
import CloudWidget from "./widgets/CloudWidget";
import DevicesWidget from "./widgets/DevicesWidget";
import { DriveDetailsModal } from "./modals/DriveDetailsModal";
import { FtpDetailsModal } from "./modals/FtpDetailsModal";

export default function Dashboard() {
    const theme = useAppStore((state) => state.theme);
    const { type: modalType, data: modalData } = useAppStore((state) => state.dashboardModal);
    const setDashboardModal = useAppStore((state) => state.setDashboardModal);

    return (
        <div className={`${styles.dashboardContainer} ${theme === "dark" ? styles.dark : styles.light}`}>
            <div className={styles.content}>
                <CollectionsWidget />
                <DrivesWidget />
                <DevicesWidget />
                <CloudWidget />
                <SmartCollectionsWidget />
                <RecentWidget />
            </div>

            {modalType === "drive" && (
                <DriveDetailsModal drive={modalData} onClose={() => setDashboardModal(null)} />
            )}
            {modalType === "ftp" && (
                <FtpDetailsModal drive={modalData} onClose={() => setDashboardModal(null)} />
            )}
        </div>
    );
}
