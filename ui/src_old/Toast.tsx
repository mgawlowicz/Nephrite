import React, { useEffect } from "react";

type ToastProps = {
  message: string;
  type?: "success" | "error";
  onClose: () => void;
};

export const Toast: React.FC<ToastProps> = ({
  message,
  type = "success",
  onClose,
}) => {
  useEffect(() => {
    const t = setTimeout(onClose, 2500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 24,
        right: 24,
        padding: "12px 16px",
        borderRadius: 8,
        background: type === "success" ? "#2ecc71" : "#e74c3c",
        color: "#fff",
        fontSize: 14,
        boxShadow: "0 4px 16px rgba(0,0,0,0.15)",
        zIndex: 9999,
      }}
    >
      {message}
    </div>
  );
};
