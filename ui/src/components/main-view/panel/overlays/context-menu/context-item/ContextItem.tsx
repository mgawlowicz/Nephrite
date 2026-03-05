import React from "react";
import styles from "./context-item.module.css";

interface ContextItemProps {
  label: string;
  shortcut?: string;
  icon?: React.ReactNode | string;
  disabled?: boolean;
  onClick: () => void;
}

export const ContextItem: React.FC<ContextItemProps> = ({ label, shortcut, icon, disabled, onClick }) => {
  return (
    <div
      className={`${styles.contextItem} ${disabled ? styles.disabled : ""}`}
      onClick={() => !disabled && onClick()}
    >
      <div>
        {icon && (
          <div className={styles.iconWrapper}>
            {typeof icon === "string" ? <img src={icon} alt={label} /> : icon}
          </div>
        )}
        <span className={styles.contextItemName}>{label}</span>
      </div>
      {shortcut && <span className={styles.contextItemKey}>{shortcut}</span>}
    </div>
  );
};
