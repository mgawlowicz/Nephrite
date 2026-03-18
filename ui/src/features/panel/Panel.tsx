import React, { useMemo } from "react";
import { useAppStore } from "../../store/useAppStore";
import styles from "./panel.module.css";
import { TabBar } from "./components/tab-bar/TabBar";
import { PanelContent } from "./components/PanelContent";

interface PanelProps {
  panelId: string;
}

export default function Panel({ panelId }: PanelProps) {
  const panel = useAppStore((s) => s.panels[panelId]);
  const setActivePanel = useAppStore((s) => s.setActivePanel);

  const activeTab = useMemo(() => {
    if (!panel) return null;
    return panel.tabs[panel.activeTabIndex] || panel.tabs[0];
  }, [panel?.tabs, panel?.activeTabIndex]);

  if (!panel) return null;

  return (
    <div
      className={styles.panel}
      onClick={() => { setActivePanel(panelId); }}
      onContextMenu={(e) => { e.preventDefault(); }}
    >
      <TabBar panelId={panelId} />
      <PanelContent panelId={panelId} panel={panel} activeTab={activeTab} />
    </div>
  );
}
