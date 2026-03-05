import React from "react";
import styles from "./context-menu.module.css";
import { ContextItem } from "./context-item/ContextItem";

interface ContextGroupProps {
  items: {
    label: string;
    shortcut?: string;
    icon?: React.ReactNode | string;
    disabled?: boolean;
    onClick: () => void;
  }[];
}

export const ContextGroup: React.FC<ContextGroupProps> = ({ items }) => {
  return (
    <div className={styles.contextItemWrapper}>
      {items.map((item, index) => (
        <ContextItem
          key={index}
          label={item.label}
          shortcut={item.shortcut}
          icon={item.icon}
          disabled={item.disabled}
          onClick={item.onClick}
        />
      ))}
    </div>
  );
};
