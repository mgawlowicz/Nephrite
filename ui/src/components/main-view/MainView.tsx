import React from "react";
import Panel from "./panel/Panel";
import styles from "./main-view.module.css";
import { useAppStore } from "../../store/useAppStore";

export default function MainView() {
  const { leftPanel, rightPanel } = useAppStore();
  const theme = useAppStore((state) => state.theme);

  return (
    <div className={`${styles.mainView} ${theme === "dark" ? styles.dark : styles.light}`}>
      <Panel panelId="left" />
      {rightPanel.path && (
        <Panel panelId="right" />
      )}
    </div>
  );
}
