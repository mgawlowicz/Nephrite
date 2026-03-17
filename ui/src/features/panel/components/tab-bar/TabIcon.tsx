import React from 'react';
import TabBarStyles from './tab-bar.module.css';
import FolderIcon from "/assets/outlined-icons/new-icons/folder-simple-fill.svg?react";
import HouseIcon from "/assets/outlined-icons/new-icons/house-fill.svg?react";
import FileIcon from "/assets/outlined-icons/new-icons/file-fill.svg?react";
import FileTextIcon from "/assets/outlined-icons/new-icons/file-text-fill.svg?react";
import { Tab, getOtherPanelId } from '../../../../store/types';
import { useAppStore } from '../../../../store/useAppStore';

interface TabIconProps {
    tab: Tab;
    panelId: string;
    className?: string;
    style?: React.CSSProperties;
}

export const TabIcon: React.FC<TabIconProps> = ({ tab, panelId, className, style }) => {
    const collections = useAppStore(s => s.collections);

    if (tab.viewMode === "quick-view") {
        const state = useAppStore.getState();
        const otherPanelId = getOtherPanelId(state, panelId);
        const otherPanel = state.panels[otherPanelId];
        const previewPath = otherPanel?.selected[0];

        if (previewPath) {
            const ext = previewPath.split('.').pop()?.toLowerCase() || '';
            if (['txt', 'md', 'json', 'ts', 'tsx', 'js', 'jsx', 'rs', 'toml'].includes(ext)) {
                return <FileTextIcon className={className || TabBarStyles.tabIcon} style={style} />;
            }
            return <FileIcon className={className || TabBarStyles.tabIcon} style={style} />;
        }
        return <FileIcon className={className || TabBarStyles.tabIcon} style={style} />;
    }

    if (!tab.path || tab.path === "") {
        return <HouseIcon className={className || TabBarStyles.tabIcon} style={style} />;
    } else if (tab.path.startsWith("vfs://collection/")) {
        const id = tab.path.slice(17);
        const currentCollection = collections.find((c) => c.id === id);
        if (currentCollection && currentCollection.icon) {
            return (
                <div
                    className={className || TabBarStyles.tabIcon}
                    style={{
                        backgroundColor: currentCollection.color || "currentColor",
                        WebkitMaskImage: `url(${currentCollection.icon})`,
                        maskImage: `url(${currentCollection.icon})`,
                        WebkitMaskRepeat: "no-repeat",
                        maskRepeat: "no-repeat",
                        WebkitMaskSize: "contain",
                        maskSize: "contain",
                        width: "16px",
                        height: "16px",
                        display: "inline-block",
                        ...style
                    }}
                />
            );
        }
        return <FolderIcon className={className || TabBarStyles.tabIcon} style={style} />;
    } else {
        return <FolderIcon className={className || TabBarStyles.tabIcon} style={style} />;
    }
};
