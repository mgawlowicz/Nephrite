
import React, { useEffect, useState } from "react";
import { useDrives } from "../hooks/useDrives";
import { listDrives } from "../bridge/api";
import { useFsStore } from "../store/fsStore";
import './css/List.css'
import { getIcon, driveKind, formatDriveLabel } from "../utils/drives";

interface LocalListProps {
  onSelectDrive: (path: string, col: number) => void;
}


export const LocalList: React.FC<LocalListProps> = ({ onSelectDrive }) => {
  const drives = useDrives();
  const [showFtpModal, setShowFtpModal] = useState(false);
  const [selectedDrives, setSelectedDrives] = useState<{ 1?: string; 2?: string }>({});

  useEffect(() => {
    let mounted = true;

    const refresh = async () => {
      try {
        const raw = await listDrives();
        if (!mounted) return;
        useFsStore.getState().setDrives(
          raw.map(([mount, removable]) => ({ mount, removable }))
        );
      } catch (e) {
        console.error("DevicesList: listDrives() failed:", e);
      }
    };

    refresh();
    const id = window.setInterval(refresh, 2000);

    return () => {
      mounted = false;
      window.clearInterval(id);
    };
  }, []);

  const handleClick = (mount: string, e: React.MouseEvent) => {
    if (e.ctrlKey) {
      onSelectDrive(mount, 1);
      setSelectedDrives((prev) => ({ ...prev, 2: mount }));
    } else {
      onSelectDrive(mount, 0);
      setSelectedDrives((prev) => ({ ...prev, 1: mount }));
    }
  };

  
  const getSelectionLabel = (mount: string): string => {
    const labels: string[] = [];
    if (selectedDrives[1] === mount) labels.push("1");
    if (selectedDrives[2] === mount) labels.push("2");
    return labels.length > 0 ? labels.join(", ") : "";
  };

  return (
    <>
        <div className="label">
            <img src="../assets/colored-icons/icons8-orange-sphere-48.png" alt="Orange dot" style={{ height: 16 }} />
            <span>Local</span>
        </div>
        <ul className="ul">
            {drives.map((d) => {
                const kind = driveKind(d.removable);
                const selectionLabel = getSelectionLabel(d.mount);
                return (
                    <li key={d.mount} onClick={(e) => handleClick(d.mount, e)}>
                        <img src={getIcon(kind)} alt={d.mount} style={{ height: 20 }} />
                        <span>{formatDriveLabel(d.mount, d.removable)}</span>
                        {selectionLabel && (
                          <span className="selection-label">{selectionLabel}</span>
                        )}
                    </li>
                )
            })}
            <li
            key="add-remote" onClick={() => setShowFtpModal(true)}>
                <img src="../assets/outlined-icons/icons8-plus-24.png" alt="Add" style={{ height: 20 }} />
                <span>Add Remote Disk</span>
            </li>
        </ul>
    </>
  );
};