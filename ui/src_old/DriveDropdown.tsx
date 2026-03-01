import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Drive = {
  mount: string;
  label: string;
};

export const DriveDropdown: React.FC<{
  onSelectDrive: (path: string) => void;
}> = ({ onSelectDrive }) => {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [error, setError] = useState<string>("");
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<Drive | null>(null);

  useEffect(() => {
    const fetchDrives = async () => {
      try {
        const list = await invoke<string[]>("list_drives");

        const formatted: Drive[] = list.map((mount) => {
          const match = mount.match(/^([a-zA-Z]):\\?$/);
          return {
            mount,
            label: match ? `Disk (${match[1]}:)` : mount,
          };
        });

        setDrives(formatted);
      } catch (e: any) {
        setError(String(e));
      }
    };

    fetchDrives();
  }, []);

  const handleSelect = (drive: Drive) => {
    setSelected(drive);
    setOpen(false);
    onSelectDrive(drive.mount);
  };

  return (
    <div style={{ position: "relative", width: "25%" }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%",
          padding: "8px 12px",
          cursor: "pointer",
          borderRadius: 4,
          border: "1px solid #ccc",
          background: "#fff",
          textAlign: "left",
        }}
      >
        {selected ? selected.label : "Wybierz dysk…"}
      </button>

      {open && (
        <ul
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            width: "100%",
            margin: 0,
            padding: "4px 0",
            listStyle: "none",
            border: "1px solid #ccc",
            borderRadius: 4,
            background: "#fff",
            zIndex: 1000,
            maxHeight: 200,
            overflowY: "auto",
          }}
        >
          {drives.map(d => (
            <li
              key={d.mount}
              onClick={() => handleSelect(d)}
              style={{
                padding: "6px 12px",
                cursor: "pointer",
              }}
              onMouseEnter={e => (e.currentTarget.style.background = "#f0f0f0")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            >
              {d.label}
            </li>
          ))}
        </ul>
      )}

      {error && <p style={{ color: "crimson" }}>{error}</p>}
    </div>
  );
};
