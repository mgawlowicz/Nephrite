import React, { useState } from "react";

export const NewButton: React.FC = () => {
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          outline: "none",
          border: "none",
          backgroundColor: "transparent",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 4,
          padding: "4px 8px",
          borderRadius: 4,
          transition: "background-color 0.2s",
        }}
        onMouseEnter={e => (e.currentTarget.style.backgroundColor = "#e4e4e4")}
        onMouseLeave={e => (e.currentTarget.style.backgroundColor = "transparent")}
      >
        <img
          src="../assets/outlined-icons/icons8-plus-24.png"
          alt="New"
          style={{ height: 20 }}
        />
        <span style={{ fontSize: 16 }}>New</span>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            marginTop: 8,
            background: "#fff",
            border: "1px solid #ccc",
            borderRadius: 8,
            padding: 4,
            boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
            zIndex: 10,
            minWidth: 140,
          }}
        >
          <div
            style={{
              padding: "4px 12px",
              cursor: "pointer",
                display: 'flex',
                gap: 8,
              borderRadius: 4,

            }}
            onMouseEnter={e => (e.currentTarget.style.background = "#f0f0f0")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            onClick={() => alert("Nowy folder (funkcjonalność niezaimplementowana)")}
          >
            <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0}}><img src="../assets/colored-icons/icons8-folder-48.png" alt="Refresh" style={{height: 20}}/></button>
            <span>Folder</span>
          </div>
          <div
            style={{
              padding: "6px 10px",
              cursor: "pointer",
              display: 'flex',
                gap: 8,
                borderRadius: 4,
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "#f0f0f0")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            onClick={() => alert("Nowy plik (funkcjonalność niezaimplementowana)")}
          >
            <span>📄</span>
            <span>File</span>
          </div>
        </div>
      )}
    </div>
  );
};
