import React from 'react';
import { SearchInput } from './search-input/SearchInput';
import { WindowControls } from './window-controls/WindowControls';
import styles from './header.module.css';
import { useAppStore } from '../../store/useAppStore';

const Header: React.FC = () => {
  const theme = useAppStore((state) => state.theme);
  const setTheme = useAppStore((state) => state.setTheme);

  const isSidebarPinned = useAppStore((state) => state.isSidebarPinned);
  const toggleSidebarPinned = useAppStore((state) => state.toggleSidebarPinned);

  const handleSidebarToggle = () => {
    toggleSidebarPinned();
  };

  return (

    <header
      className={`${styles.header} ${theme === "dark" ? styles.dark : styles.light}`}
      data-tauri-drag-region
    >
      <div className={styles.headerLeft} data-tauri-drag-region>
        <button>
          <img src="../assets/outlined-icons/new-icons/cube.svg" alt="logo" />
        </button>
        <button
          onClick={handleSidebarToggle}
          aria-pressed={isSidebarPinned}
          title={
            isSidebarPinned
              ? "Odczep sidebar (auto-hide)"
              : "Przypnij sidebar (zawsze widoczny)"
          }
          className={`${styles.sidebarToggle} ${isSidebarPinned ? styles.pinned : styles.unpinned}`}
        >
          <img src={isSidebarPinned ? "../assets/outlined-icons/new-icons/sidebar-simple.svg" : "../assets/outlined-icons/new-icons/sidebar-simple.svg"} alt="sidebar toggle" />
        </button>
      </div>

      <div className={styles.headerCenter} data-tauri-drag-region>
        <SearchInput />
      </div>

      <div className={styles.headerRight} data-tauri-drag-region>
        <div className={styles.headerActions}>
          <button
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            className={`${styles.actionBtn} ${theme === "dark" ? styles.dark : styles.light}`}
            title="Toggle theme"
          >
            <img
              src="/assets/outlined-icons/new-icons/theme.svg"
              alt="toggle theme"
              className={styles.actionIcon}
            />
          </button>
        </div>
        <WindowControls />
      </div>
    </header>
  );
};

export default Header;
