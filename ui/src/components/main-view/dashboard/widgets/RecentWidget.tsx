import React, { useEffect } from "react";
import SectionWrapper from "../components/SectionWrapper";
import DashboardList from "../components/DashboardList";
import { useAppStore } from "../../../../store/useAppStore";
import { setPanelPath, handleOpenFileDefault as openFile } from "../../../../ipc/commands";
import { DirectoryEntry } from "../../../../store/types";

export default function RecentWidget() {
    const { recentItems, loadRecentItems, logRecentActivity } = useAppStore();
    const { activePanel, setActivePanel, leftPanel, rightPanel } = useAppStore();
    const disks = useAppStore((state) => state.disks);

    useEffect(() => {
        loadRecentItems();
    }, [loadRecentItems]);

    const handleItemClick = async (item: DirectoryEntry) => {
        if (item.is_dir) {
            setActivePanel(activePanel);
            const panel = activePanel === "left" ? leftPanel : rightPanel;
            await setPanelPath(activePanel, item.path, panel.sortKey, panel.sortDir);
        } else {
            await openFile(item.path);
        }
        await logRecentActivity(item.path, item.is_dir);
        await loadRecentItems();
    };

    const items = recentItems.map(item => {
        let title = item.name;

        // Sync with sidebar naming for disks
        const pathLower = item.path.toLowerCase();
        const disk = disks.find(d => {
            const m = d.mount_point.toLowerCase();
            return pathLower === m || pathLower === m + "\\" || pathLower === m + "/";
        });

        if (disk) {
            title = disk.name; // This will be "Disk (C:)" or "USB (D:)" etc.
        }

        return {
            title,
            path: item.path,
            entry: item,
            subtitle: item.formatted_date || "Frequent",
            onClick: () => handleItemClick(item)
        };
    });

    const displayItems = items.length > 0 ? items : [
        {
            title: "No recent activity",
            icon: "/assets/outlined-icons/new-icons/file-text-fill.svg",
            status: "coming-soon" as const
        }
    ];

    return (
        <SectionWrapper title="Recent Activity" flex={1}>
            <DashboardList items={displayItems} />
        </SectionWrapper>
    );
}
