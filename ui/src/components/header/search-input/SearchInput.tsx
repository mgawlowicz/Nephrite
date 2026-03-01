import React, { useState, useEffect, useCallback } from "react";
import styles from "./search-input.module.css";
import { useAppStore } from "../../../store/useAppStore";

export const SearchInput: React.FC = () => {
  const theme = useAppStore((state) => state.theme);
  const [modalOpen, setModalOpen] = useState(false);

  const toggleModal = useCallback(() => setModalOpen((prev) => !prev), []);
  const closeModal = useCallback(() => setModalOpen(false), []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Otwieranie/zamykanie: Ctrl/Cmd + T
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "t") {
        e.preventDefault();
        toggleModal();
      }
      if (e.key === "Escape") {
        closeModal();
      }
      if (e.key === "Enter" && modalOpen) {
        e.preventDefault();
        closeModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleModal, closeModal, modalOpen]);

  return (
    <>
      <div
        className={styles.searchTrigger}
        onClick={toggleModal}
        role="button"
        tabIndex={0}
        aria-label="Search items or commands"
      >
        <img
          src="/assets/outlined-icons/magnifying-glass.svg"
          alt=""
          className={styles.searchTrigger__icon}
        />
        <span className={styles.searchTrigger__text}>Search or enter command</span>
      </div>

      {modalOpen && (
        <div className={styles.searchModalBackdrop} onClick={closeModal}>
          <div
            className={styles.searchModal}
            onClick={(e) => e.stopPropagation()}
          >
            {/* INPUT HEADER */}
            <div className={styles.searchModal__inputwrap}>
              <img
                src="/assets/outlined-icons/magnifying-glass.svg"
                alt=""
                className={styles.searchModal__icon}
              />
              <input
                type="text"
                className={styles.searchModal__input}
                placeholder="Search or enter command"
                autoFocus
              />
              <div className={styles.searchModal__shortcut}>Win + T</div>
            </div>

            {/* CONTENT / PLACEHOLDERS */}
            <div className={styles.content}>
              {/* FILE FILTERS SECTION */}
              <div className={styles.section}>
                <p className={styles.sectionLabel}>Filter by type...</p>
                <div className={styles.pills}>
                  <div className={styles.pill}>
                    <span>📁 Folders</span>
                  </div>
                  <div className={styles.pill}>
                    <span>🖼️ Images</span>
                  </div>
                  <div className={styles.pill}>
                    <span>📄 Documents</span>
                  </div>
                  <div className={styles.pill}>
                    <span>📦 Archives</span>
                  </div>
                  <div className={styles.pill}>
                    <span>✨ AI Scan</span>
                  </div>
                </div>
              </div>

              {/* RECENT PATHS & FILES */}
              <div className={styles.section}>
                <p className={styles.sectionLabel}>Recent items</p>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/code-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>src-tauri/src/main.rs</span>
                    <span className={styles.itemSub}>D:/Projects/Rust/flux-commander</span>
                  </div>
                  <div className={styles.itemShortcut}>2m ago</div>
                </div>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/file-archive-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>Project_Assets_v2.zip</span>
                    <span className={styles.itemSub}>Downloads/Design/Archive</span>
                  </div>
                  <div className={styles.itemShortcut}>1h ago</div>
                </div>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/terminal-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>build_script.sh</span>
                    <span className={styles.itemSub}>scripts/ci</span>
                  </div>
                </div>
              </div>

              {/* SYSTEM COMMANDS & AI */}
              <div className={styles.section}>
                <p className={styles.sectionLabel}>Commands & AI</p>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/terminal-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>Open Integrated Terminal</span>
                    <span className={styles.itemSub}>Launch shell in current directory</span>
                  </div>
                  <div className={styles.itemShortcut}>Alt+T</div>
                </div>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/brain-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>AI: Summarize folder contents</span>
                    <span className={styles.itemSub}>Generate intelligence report for selected path</span>
                  </div>
                  <div className={styles.itemShortcut}>Ctrl+AI</div>
                </div>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/folder-lock-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>Toggle Hidden Files</span>
                    <span className={styles.itemSub}>Show or hide dotfiles and system entries</span>
                  </div>
                  <div className={styles.itemShortcut}>H</div>
                </div>
                <div className={styles.item}>
                  <div className={styles.itemIcon}>
                    <img src="/assets/outlined-icons/new-icons/database-fill.svg" alt="" style={{ filter: 'invert(1)' }} />
                  </div>
                  <div className={styles.itemContent}>
                    <span className={styles.itemName}>Calculate Directory Sizes</span>
                    <span className={styles.itemSub}>Scan disk to find large folders</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
