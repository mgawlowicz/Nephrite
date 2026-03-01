import React from "react";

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
  const [hover, setHover] = React.useState(false);

  return (
    <button
      onClick={disabled ? undefined : onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        outline: "none",
        border: "none",
        backgroundColor: hover && !disabled ? "#e4e4e4" : "transparent",
        cursor: disabled ? "" : "pointer",
        display: "flex",
        padding: 4,
        borderRadius: 4,
        opacity: disabled ? 0.4 : 1,
        transition: "background-color 0.2s, opacity 0.2s",
      }}
    >
      <img src={icon} alt={alt} style={{ height: 20 }} />
    </button>
  );
};
