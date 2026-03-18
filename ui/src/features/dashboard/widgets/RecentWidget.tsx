import React, { useEffect } from "react";
import SectionWrapper from "../components/SectionWrapper";
import DashboardList from "../components/DashboardList";
import { useAppStore } from "../../../store/useAppStore";
import { setPanelPath, handleOpenFileDefault as openFile } from "../../../ipc/commands";
import { DirectoryEntry } from "../../../ipc/types";
import { getOtherPanelId } from "../../../store/types";
import { useSidebarContextMenu } from "../../sidebar/hooks/useSidebarContextMenu";

interface WrapperProps {
    id: string;
    onPointerDown?: (e: React.PointerEvent<HTMLDivElement>, id: string) => void;
    isDraggedOver?: boolean;
    isDragging?: boolean;
}

export default function RecentWidget(props: WrapperProps) {
    const { 
        recentItems, 
        loadRecentItems, 
        logRecentActivity, 
        activePanel, 
        disks 
    } = useAppStore();
    const { handleNavigate } = useSidebarContextMenu(activePanel);

    useEffect(() => {
        loadRecentItems();
    }, [loadRecentItems]);

    const handleItemClick = async (e: React.MouseEvent, item: DirectoryEntry) => {
        if (item.is_dir) {
            await handleNavigate(item.path, { isMeta: e.ctrlKey || e.metaKey });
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
            onClick: (e: React.MouseEvent) => handleItemClick(e, item)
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
        <SectionWrapper title="Recent Activity" flex={1} {...props}>
            <DashboardList items={displayItems} />
        </SectionWrapper>
    );
}
