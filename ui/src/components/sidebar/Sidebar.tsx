import React, { useState, useEffect } from "react";
import styles from "./sidebar.module.css";
import { useAppStore } from "../../store/useAppStore";
import { sidebarSections } from "./config/sidebarSections";
import { SidebarFooter } from "./components/SidebarFooter";
import {
  sidebarFooterActionsMain,
  sidebarFooterActionSecondary
} from "./config/sidebarFooterActions";
import { useSidebarWidth } from "../../hooks/useSidebarWidth";

export default function Sidebar() {
  const theme = useAppStore((state) => state.theme);
  const isPinned = useAppStore((state) => state.isSidebarPinned);

  const themeClass = theme === "dark" ? styles.dark : styles.light;

  // Lokalna widoczność tylko dla auto-hide
  const [isVisible, setIsVisible] = useState(true);

  // Gdy jest przypięty → sidebar zawsze widoczny
  useEffect(() => {
    if (isPinned) {
      setIsVisible(true);
    }
  }, [isPinned]);

  const {
    width,
    isResizing,
    onResizeStart,
    onResizerDoubleClick,
  } = useSidebarWidth({
    initialWidthRatio: 0.15,
    minWidthRatio: 0.10,
  });

  const handleMouseEnter = () => {
    if (!isPinned) setIsVisible(true);
  };

  const handleMouseLeave = () => {
    if (!isPinned) setIsVisible(false);
  };

  return (
    <>
      {/* EDGE HOVER ZONE — minimalna strefa */}
      {!isPinned && (
        <div
          className={styles.edgeHover}
          onMouseEnter={() => setIsVisible(true)}
        />
      )}

      {/* SAM sidebar */}
      <div
        className={`
          ${styles.sidebar}
          ${themeClass}
          ${!isPinned ? styles.autoHideMode : ""}
          ${!isPinned ? (isVisible ? styles.visible : styles.hidden) : ""}
        `}
        style={{ width: `${width}px` }}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className={styles.sidebarMain}>
          {sidebarSections.map((section) => {
            const SectionComponent = section.component;
            return <SectionComponent key={section.id} />;
          })}
        </div>

        {/* <SidebarFooter
            theme={theme}
            mainActions={sidebarFooterActionsMain}
            secondaryAction={sidebarFooterActionSecondary}
          /> */}

        <div
          className={`${styles.sidebarResizer} ${isResizing ? styles.sidebarResizerActive : ""
            }`}
          onMouseDown={onResizeStart}
          onDoubleClick={onResizerDoubleClick}
        />
      </div>
    </>
  );
}
