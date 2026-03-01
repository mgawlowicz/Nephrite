import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

type Device = {
  id: string;
  name: string;
  type: "local" | "network" | "cloud";
};

export const DevicesList: React.FC<{
  onSelectDevice?: (deviceId: string) => void;
}> = ({ onSelectDevice }) => {
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");

  // Pobieramy nazwę bieżącego komputera
  useEffect(() => {
    const fetchComputerName = async () => {
      try {
        const name = await invoke<string>("get_computer_name");
        const localDevice: Device = {
          id: "local_pc",
          name: name || "This PC",
          type: "local",
        };
        setDevices([localDevice]);
      } catch (e) {
        console.error("Error fetching computer name:", e);
      }
    };

    fetchComputerName();
  }, []);

  const handleSelect = (device: Device) => {
    setSelectedDevice(device.id);
    onSelectDevice?.(device.id);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12}}>
        <div style={{ display: 'flex', flexDirection: 'row' , gap: 8, alignItems: 'center'}}>
            <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0}}><img src="../assets/colored-icons/icons8-blue-sphere-48.png" alt="Refresh" style={{height: 16}}/></button>
            <span style={{ fontSize: "20px" }}>Devices</span>
        </div>
      <ul style={{margin: 0, display: "flex", flexDirection: "column", listStyle: "none", padding: 0, gap: 4 }}>
        {devices.map((d) => (
          <li
            key={d.id}
            // onClick={() => handleSelect(d)}
            style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
                padding: "4px 12px",
                cursor: "pointer",
                borderRadius: 4,
            }}
          >
            <span>{d.type === "local" ? <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0}}><img src="../assets/colored-icons/icons8-pc-48.png" alt="Refresh" style={{height: 20}}/></button> : "🌐"}</span>
            <span>{d.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
