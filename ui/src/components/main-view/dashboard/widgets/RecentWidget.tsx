import React from "react";
import SectionWrapper from "../components/SectionWrapper";
import DashboardList from "../components/DashboardList";

export default function RecentWidget() {
    const items = [
        {
            title: "History logs",
            path: "...",
            icon: "/assets/outlined-icons/new-icons/file-text-fill.svg",
            subtitle: "Coming soon",
            status: "coming-soon" as const
        }
    ];

    return (
        <SectionWrapper title="Recent Activity" flex={1}>
            <DashboardList items={items} />
        </SectionWrapper>
    );
}
