import React from "react";
import "./css/ActionButtons.css";

type ActionButtonProps = {
  icon: string;
  alt?: string;
  disabled?: boolean;
  onClick?: () => void;
};

export const ActionButton: React.FC<ActionButtonProps> = ({
  icon,
  alt = "",
  disabled = true,
  onClick,
}) => {
  return (
    <button
      className={`action-btn ${disabled ? "is-disabled" : ""}`}
      onClick={disabled ? undefined : onClick}
      aria-disabled={disabled}
      title={alt}
    >
      <img src={icon} alt={alt} className="action-icon" />
    </button>
  );
};
