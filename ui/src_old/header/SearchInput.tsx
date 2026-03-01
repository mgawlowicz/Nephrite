
import React, { useState, useEffect, useCallback } from "react";
import "./css/SearchInput.css";

export const SearchInput: React.FC = () => {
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
      // Zamykanie: Esc
      if (e.key === "Escape") {
        closeModal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleModal, closeModal]);

  return (
    <>
      <div
        className="search-trigger"
        onClick={toggleModal}
        role="button"
        tabIndex={0}
        aria-label="Otwórz wyszukiwanie lub wpisz komendę (Ctrl/Cmd + T)"
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleModal();
          }
        }}
      >
        <img src="../assets/outlined-icons/icons8-search-48.png" alt="Search" className="search-trigger__icon"></img>
        <span className="search-trigger__text">Search or enter command</span>
      </div>
      {modalOpen && (
        <div
          className="search-modal__backdrop"
          onClick={closeModal}
          role="presentation"
        >
          <div
            className="search-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Wyszukiwanie i komendy"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="search-modal__inputwrap">
              <img
                src="../assets/outlined-icons/icons8-search-48.png"
                alt=""
                aria-hidden="true"
                className="search-modal__icon"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

