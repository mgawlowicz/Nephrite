import React from "react";
import Panel from "./panel/Panel";
import styles from "./main-view.module.css";
import { useAppStore } from "../../store/useAppStore";

export default function MainView() {
  const { leftPanel, rightPanel } = useAppStore();
  return (
    <div className={styles.mainView}>
      <Panel panelId="left" />
      {rightPanel.tabs.length > 0 && (
        <Panel panelId="right" />
      )}
    </div>
  );
}
