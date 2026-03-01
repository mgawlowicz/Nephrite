// import React, { useEffect, useState } from "react";
// import { invoke } from "@tauri-apps/api/core";

// type Drive = {
//   mount: string;
//   label: "Disk" | "USB";
// };

// export const DrivesList: React.FC<{
//   onSelectDrive?: (path: string, col: 1 | 2) => void
// }> = ({ onSelectDrive }) => {
//   const [drives, setDrives] = useState<Drive[]>([]);
//   const [selectedDrives, setSelectedDrives] = useState<{ 1?: string; 2?: string }>({});
//   const [error, setError] = useState<string>("");

//   useEffect(() => {
//     const fetchDrives = async () => {
//       try {
//         const list = await invoke<Drive[]>("list_drives");

//         setDrives(list);

//         if (list.length > 0) {
//           const defaultDrive = list[0].mount;
//           setSelectedDrives({ 1: defaultDrive });
//           onSelectDrive?.(defaultDrive, 1);
//         }
//       } catch (e: any) {
//         setError(String(e));
//       }
//     };

//     fetchDrives();
//   }, []);

//   const getIcon = (kind: "Disk" | "USB") => {
//     return kind === "Disk"
//       ? "../assets/colored-icons/icons8-ssd-48.png"
//       : "../assets/colored-icons/icons8-usb-48.png";
//   };

//   function formatMount(mount: string): string {
//     // Windows: C:\ -> C:
//     const winMatch = mount.match(/^([a-zA-Z]):/);
//     if (winMatch) return `${winMatch[1].toUpperCase()}:`;

//     // Linux/macOS: /mnt/usb1 -> usb1, /Volumes/MyUSB -> MyUSB
//     const parts = mount.split("/").filter(Boolean);
//     return parts.length > 0 ? parts[parts.length - 1] : mount;
//   }


//   // useEffect(() => {
//   //   const fetchDrives = async () => {
//   //     try {
//   //       const list = await invoke<string[]>("list_drives");

//   //       const formatted: Drive[] = list.map((mount) => {
//   //         const match = mount.match(/^([a-zA-Z]):\\?$/);
//   //         return {
//   //           mount,
//   //           label: match ? `Disk (${match[1]}:)` : mount,
//   //           type: match ? "Disk" : "Unknown",
//   //         };
//   //       });

//   //       setDrives(formatted);

//   //       if (formatted.length > 0) {
//   //         const defaultDrive = formatted[0].mount; // np. C: lub pierwszy dysk
//   //         setSelectedDrives({ 1: defaultDrive });
//   //         onSelectDrive?.(defaultDrive, 1);
//   //       }

//   //     } catch (e: any) {
//   //       setError(String(e));
//   //     }
//   //   };

//   //   fetchDrives();
//   // }, []);

//   const handleSelect = (mount: string, ev: React.MouseEvent) => {
//     const column: 1 | 2 = ev.ctrlKey ? 2 : 1;

//     setSelectedDrives(prev => ({
//       ...prev,
//       [column]: mount,
//       ...(column === 1 ? { 2: prev[2] } : { 1: prev[1] }), // ewentualnie wyczyść drugą kolumnę jeśli chcesz
//     }));

//     onSelectDrive?.(mount, column);
//   };

//   return (
//     <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
//       <div style={{ display: 'flex', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
//         <button style={{ outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0 }}><img src="../assets/colored-icons/icons8-orange-sphere-48.png" alt="Refresh" style={{ height: 16 }} /></button>
//         <span style={{ fontSize: "20px" }}>Local</span>
//       </div>
//       <ul style={{ margin: 0, display: "flex", flexDirection: "column", listStyle: "none", padding: 0, gap: 4 }}>
//         {drives.map((d) => {
//           // Sprawdzamy, czy dany dysk jest wybrany w którejkolwiek kolumnie
//           const columnSelected = Object.entries(selectedDrives).find(([col, mount]) => mount === d.mount);
//           const isSelected = !!columnSelected;
//           const columnLabel = columnSelected ? columnSelected[0] : null;

//           return (
//             <li
//               key={d.mount}
//               onClick={(ev) => handleSelect(d.mount, ev)}
//               style={{
//                 display: "flex",
//                 gap: "8px",
//                 alignItems: "center",
//                 padding: "4px 12px",
//                 cursor: "pointer",
//                 borderRadius: 4,
//                 backgroundColor:
//                   selectedDrives[1] === d.mount || selectedDrives[2] === d.mount
//                     ? "#dbdbdb"
//                     : "transparent",
//                 transition: "background-color 0.2s",
//               }}
//               onMouseEnter={(e) => {
//                 if (selectedDrives[1] !== d.mount && selectedDrives[2] !== d.mount)
//                   e.currentTarget.style.backgroundColor = "#dbdbdb";
//               }}
//               onMouseLeave={(e) => {
//                 if (selectedDrives[1] !== d.mount && selectedDrives[2] !== d.mount)
//                   e.currentTarget.style.backgroundColor = "transparent";
//               }}
//             >
//               <span style={{ fontSize: "16px" }}><button style={{ outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0 }}><img src={getIcon(d.label)} alt={d.label} style={{ height: 20 }} /></button></span>
//               <span>{d.label} ({formatMount(d.mount)})</span>
//               {(selectedDrives[1] === d.mount && selectedDrives[2] === d.mount)
//                 ? <span style={{ marginLeft: "auto" }}>1, 2</span>
//                 : selectedDrives[1] === d.mount
//                   ? <span style={{ marginLeft: "auto" }}>1</span>
//                   : selectedDrives[2] === d.mount
//                     ? <span style={{ marginLeft: "auto" }}>2</span>
//                     : null}
//             </li>
//           );
//         })}
//         <li
//           key="add-remote"
//           onClick={() => {
//             // Tutaj np. otwórz modal lub formularz do dodania FTP/Remote
//           }}
//           style={{
//             display: "flex",
//             gap: "8px",
//             alignItems: "center",
//             padding: "4px 12px",
//             cursor: "pointer",
//             borderRadius: 4,
//             backgroundColor: "transparent",
//             transition: "background-color 0.2s",
//           }}
//           onMouseEnter={(e) => {
//             e.currentTarget.style.backgroundColor = "#dbdbdb";
//           }}
//           onMouseLeave={(e) => {
//             e.currentTarget.style.backgroundColor = "transparent";
//           }}
//         >
//           <span style={{ fontSize: "16px" }}>
//             <button
//               style={{
//                 outline: "none",
//                 border: "none",
//                 backgroundColor: "transparent",
//                 cursor: "pointer",
//                 display: "flex",
//                 padding: 0,
//               }}
//             >
//               <img
//                 src="../assets/outlined-icons/icons8-plus-24.png"
//                 alt="Add"
//                 style={{ height: 20 }}
//               />
//             </button>
//           </span>
//           <span>Add Remote Disk</span>
//         </li>
//       </ul>
//       {error && <p style={{ color: "crimson" }}>{error}</p>}
//     </div>
//   );
// };

import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { relative } from "node:path";

type Drive = {
  mount: string;
  label: "Disk" | "USB";
};

export const DrivesList: React.FC<{
  onSelectDrive?: (path: string, col: 1 | 2) => void;
}> = ({ onSelectDrive }) => {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [selectedDrives, setSelectedDrives] = useState<{ 1?: string; 2?: string }>({});
  const [error, setError] = useState<string>("");

  const [showFtpModal, setShowFtpModal] = useState(false);
  const [ftpHost, setFtpHost] = useState("");
  const [ftpPort, setFtpPort] = useState("21");
  const [ftpUser, setFtpUser] = useState("");
  const [ftpPassword, setFtpPassword] = useState("");

  useEffect(() => {
    const fetchDrives = async () => {
      try {
        const list = await invoke<Drive[]>("list_drives");
        setDrives(list);
        if (list.length > 0) {
          const defaultDrive = list[0].mount;
          setSelectedDrives({ 1: defaultDrive });
          onSelectDrive?.(defaultDrive, 1);
        }
      } catch (e: any) {
        setError(String(e));
      }
    };
    fetchDrives();
  }, []);

  const getIcon = (kind: "Disk" | "USB") =>
    kind === "Disk"
      ? "../assets/colored-icons/icons8-ssd-48.png"
      : "../assets/colored-icons/icons8-usb-48.png";

  function formatMount(mount: string): string {
    const winMatch = mount.match(/^([a-zA-Z]):/);
    if (winMatch) return `${winMatch[1].toUpperCase()}:`;
    const parts = mount.split("/").filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : mount;
  }

  const handleSelect = (mount: string, ev: React.MouseEvent) => {
    const column: 1 | 2 = ev.ctrlKey ? 2 : 1;
    setSelectedDrives(prev => ({
      ...prev,
      [column]: mount,
      ...(column === 1 ? { 2: prev[2] } : { 1: prev[1] }),
    }));
    onSelectDrive?.(mount, column);
  };

  const handleAddFtp = () => {
    console.log("Dodaj FTP:", { ftpHost, ftpPort, ftpUser, ftpPassword });
    // tutaj możesz wywołać Tauri command np. add_ftp
    setShowFtpModal(false);
    setFtpHost("");
    setFtpPort("21");
    setFtpUser("");
    setFtpPassword("");
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <button style={{ outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0 }}>
          <img src="../assets/colored-icons/icons8-orange-sphere-48.png" alt="Refresh" style={{ height: 16 }} />
        </button>
        <span style={{ fontSize: "20px" }}>Local</span>
      </div>

      <ul style={{ margin: 0, display: "flex", flexDirection: "column", listStyle: "none", padding: 0, gap: 4 }}>
        {drives.map((d) => {
          const columnSelected = Object.entries(selectedDrives).find(([col, mount]) => mount === d.mount);
          const isSelected = !!columnSelected;

          return (
            <li
              key={d.mount}
              onClick={(ev) => handleSelect(d.mount, ev)}
              style={{
                display: "flex",
                gap: "8px",
                alignItems: "center",
                padding: "4px 12px",
                cursor: "pointer",
                borderRadius: 4,
                backgroundColor: selectedDrives[1] === d.mount || selectedDrives[2] === d.mount ? "#dbdbdb" : "transparent",
                transition: "background-color 0.2s",
              }}
              onMouseEnter={(e) => {
                if (selectedDrives[1] !== d.mount && selectedDrives[2] !== d.mount)
                  e.currentTarget.style.backgroundColor = "#dbdbdb";
              }}
              onMouseLeave={(e) => {
                if (selectedDrives[1] !== d.mount && selectedDrives[2] !== d.mount)
                  e.currentTarget.style.backgroundColor = "transparent";
              }}
            >
              <span style={{ fontSize: "16px" }}>
                <button style={{ outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0 }}>
                  <img src={getIcon(d.label)} alt={d.label} style={{ height: 20 }} />
                </button>
              </span>
              <span>{d.label} ({formatMount(d.mount)})</span>
              {selectedDrives[1] === d.mount && selectedDrives[2] === d.mount ? <span style={{ marginLeft: "auto" }}>1, 2</span> :
                selectedDrives[1] === d.mount ? <span style={{ marginLeft: "auto" }}>1</span> :
                  selectedDrives[2] === d.mount ? <span style={{ marginLeft: "auto" }}>2</span> : null}
            </li>
          );
        })}

        {/* Przycisk dodawania Remote Disk */}
        <li
          key="add-remote"
          onClick={() => setShowFtpModal(true)}
          style={{
            display: "flex",
            gap: "8px",
            alignItems: "center",
            padding: "4px 12px",
            cursor: "pointer",
            borderRadius: 4,
            backgroundColor: "transparent",
            transition: "background-color 0.2s",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#dbdbdb"; }}
          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "transparent"; }}
        >
          <span style={{ fontSize: "16px" }}>
            <button style={{ outline: "none", border: "none", backgroundColor: "transparent", cursor: "pointer", display: "flex", padding: 0 }}>
              <img src="../assets/outlined-icons/icons8-plus-24.png" alt="Add" style={{ height: 20 }} />
            </button>
          </span>
          <span>Add Remote Disk</span>
        </li>
      </ul>

      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {/* Modal FTP */}
      {showFtpModal && (
        <>
          <div
              onClick={() => setShowFtpModal(false)}
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                width: "100vw",
                height: "100vh",
                backgroundColor: "rgba(0,0,0,0.3)",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                zIndex: 1000,
                }}
              >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                  backgroundColor: "#fff",
                  padding: "8px",
                  borderRadius: 12,
                  width: "80%",
                  minHeight: 200,
                  maxWidth: 600,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "start",
                  gap: 8,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
              }}
            >
              <h3>Add FTP / Remote Disk</h3>
              <label
                style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                Name: 
                <input 
                  value={ftpHost} 
                  onChange={(e) => setFtpHost(e.target.value)}
                  style={{
                      padding: '8px 12px',
                      borderRadius: 4,
                      border: '1px solid #cecece',
                      flex: 1,
                      outline: 'none'
                    }}
                />
              </label>
              <label
                style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                Host: 
                <input 
                  value={ftpHost} 
                  onChange={(e) => setFtpHost(e.target.value)} 
                  style={{
                    padding: '8px 12px',
                    borderRadius: 4,
                    border: '1px solid #cecece',
                    flex: 1,
                    outline: 'none'
                  }}
                />
              </label>
              <label
                style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                Port: 
                <input 
                  value={ftpPort} 
                  onChange={(e) => setFtpPort(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 4,
                    border: '1px solid #cecece',
                    flex: 1,
                    outline: 'none'
                  }} 
                />
              </label>
              <label
                style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                Username: 
                <input 
                  value={ftpUser} 
                  onChange={(e) => 
                  setFtpUser(e.target.value)}
                  style={{
                      padding: '8px 12px',
                      borderRadius: 4,
                      border: '1px solid #cecece',
                      flex: 1,
                      outline: 'none'
                  }}
                />
              </label>
              <label
                style={{
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                Password: 
                <input 
                  type="password" 
                  value={ftpPassword} 
                  onChange={(e) => setFtpPassword(e.target.value)} 
                  style={{
                    padding: '8px 12px',
                    borderRadius: 4,
                    border: '1px solid #cecece',
                    flex: 1,
                    outline: 'none'
                  }}
              />
              </label>
              <div style={{ 
                display: 'flex', 
                gap: 8, 
                justifyContent: 'flex-end', 
                width: '100%' 
              }}
              >
              <button 
                onClick={handleAddFtp}
                style={{
                  outline: 'none',
                  border: '1px solid #cecece',
                  backgroundColor: 'transparent',
                  padding: '8px 12px',
                  minWidth: 144,
                  borderRadius: 4,
                  cursor: 'pointer'
                }}
              >
              Add
              </button>
              <button 
                onClick={() => setShowFtpModal(false)}
                style={{
                  outline: 'none',
                  border: '1px solid #cecece',
                  backgroundColor: 'transparent',
                  padding: '8px 12px',
                  minWidth: 144,
                  borderRadius: 4,
                  cursor: 'pointer',
                }}
              >
              Cancel
              </button>
              </div>
            </div>
          </div>
          
        </>
      )}
    </div>
  );
};
