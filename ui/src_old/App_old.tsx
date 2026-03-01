import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { DrivesList } from "./LocalList";
import { FileColumn } from "./FileColumn";
import { DevicesList } from "./DevicesList";
// import { SearchInput } from "./SearchInput";
import Header from "./header/Header";
import Sidebar from "./sidebar/Sidebar";

import { initEventBridge } from "./bridge/eventBridge";
import { listDrives } from "./bridge/api";
import { useFsStore } from "./store/fsStore";
import MainView from "./main-view/MainView";


type DirEntryInfo = {
  name: string;
  ext: string;
  path: string;
  is_dir: boolean;
  size?: number;
  modified?: string;
};

type ColumnState = {
  currentPath: string;
  entries: DirEntryInfo[];
  selectedPaths: Set<string>;
};

function formatSize(bytes: number | undefined): string {
  if (bytes === null) return "-";
  if (bytes === undefined) return "-";
  if (bytes === 0) return "0B";

  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let size = bytes;

  while (size >= 1024 && i < units.length - 1) {
    size = size / 1024;
    i++;
  }

  return `${size.toFixed(1)}${units[i]}`;
}

export const App: React.FC = () => {
  const win = getCurrentWindow()
  const [currentPath, setCurrentPath] = useState<string>("");
  const [entries, setEntries] = useState<DirEntryInfo[]>([]);
  const [error, setError] = useState<string>("");
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const paths = Array.from(selectedPaths);

  useEffect(() => {
    initEventBridge();

    listDrives().then((raw) => {
      console.log('[invoke] list_drives ->', raw);
      useFsStore.getState().setDrives(
        raw.map(([mount, removable]) => ({ mount, removable }))
      );
    });
  }, []);




  const [columns, setColumns] = useState<{ 1: ColumnState; 2: ColumnState }>({
    1: { currentPath: "/", entries: [], selectedPaths: new Set() },
    2: { currentPath: "/", entries: [], selectedPaths: new Set() },
  });

  


  const pickFolder = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        recursive: false
      });
      if (typeof selected === "string") {
        setCurrentPath(selected);
        const list = await invoke<DirEntryInfo[]>("list_dir", { path: selected });
        setEntries(list);
        setError("");
      }
    } catch (e: any) {
      setError(String(e));
    }
  };

  const refresh = async () => {
    if (!currentPath) return;
    try {
      const list = await invoke<DirEntryInfo[]>("list_dir", { path: currentPath });
      setEntries(list);
      setError("");
    } catch (e: any) {
      setError(String(e));
    }
  };

const goUp = async (col: 1 | 2) => {
  const currentPath = columns[col].currentPath;
  if (!currentPath) return;

  const parent = await invoke<string | null>("parent_dir", { path: currentPath });
  if (!parent) return;

  enterDir(col, parent);
};

  const enterDir = async (col: 1 | 2, path: string) => {
    try {
      const list = await invoke<DirEntryInfo[]>("list_dir", { path });
      setColumns(prev => ({
        ...prev,
        [col]: {
          currentPath: path,
          entries: list,
          selectedPaths: new Set(),
        },
      }));
    } catch (e) {
      console.error(e);
    }
  };
  
const toggleSelect = (
  col: 1 | 2,
  e: React.MouseEvent,
  entry: DirEntryInfo
) => {
  e.stopPropagation();

  const otherCol: 1 | 2 = col === 1 ? 2 : 1;

  setColumns(prev => {
    const current = prev[col];
    let nextSelected = new Set(current.selectedPaths);

    if (e.ctrlKey || e.metaKey) {
      // CTRL → toggle
      if (nextSelected.has(entry.path)) {
        nextSelected.delete(entry.path);
      } else {
        nextSelected.add(entry.path);
      }
    } else {
      // zwykły klik
      if (
        nextSelected.size === 1 &&
        nextSelected.has(entry.path)
      ) {
        // klik w już zaznaczony → odznacz
        nextSelected.clear();
      } else {
        nextSelected = new Set([entry.path]);
      }
    }

    return {
      ...prev,
      [col]: {
        ...current,
        selectedPaths: nextSelected,
      },
      [otherCol]: {
        ...prev[otherCol],
        selectedPaths: new Set(), // ❗ czyścimy drugą kolumnę
      },
    };
  });
};

useEffect(() => {
  const init = async () => {
    try {
      const drives = await invoke<string[]>("list_drives");
      if (drives.length === 0) return;

      // np. C:\
      const firstDrive = drives[0];

      enterDir(1, firstDrive);
    } catch (e) {
      console.error(e);
    }
  };

  init();
}, []);



  const selectedEntries = entries.filter(e => selectedPaths.has(e.path));

  const selectedFolders = selectedEntries.filter(e => e.is_dir).length;
  const selectedFiles = selectedEntries.filter(e => !e.is_dir).length;
  const selectedSize = selectedEntries.reduce((acc, e) => acc + (e.size ?? 0), 0);
  const totalFolders = entries.filter(e => e.is_dir).length;
  const totalFiles = entries.filter(e => !e.is_dir).length;

  return (
    <div style={{ fontFamily: "Inter, system-ui, sans-serif", display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <Header />
      <main style={{ display: 'flex', width: '100%', height: '100%' }}>
        {/* <div className='sidebar' style={{ display: 'flex', flexDirection: 'column', padding: '24px', width: '17%', height: 'calc(100dvh - 105px)' , borderRight: '1px solid #cecece', backgroundColor: '#F5F5F5', gap: 24}}>
          <DevicesList />
          <DrivesList
            onSelectDrive={(path, col) => {
              enterDir(col, path);
            }}
          />
          <div>
            <div style={{ display: 'flex', flexDirection: 'row' , gap: 8, alignItems: 'center'}}>
              <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0}}><img src="../assets/colored-icons/icons8-cyan-sphere-48.png" alt="Refresh" style={{height: 16}}/></button>
              <span style={{ fontSize: "20px" }}>Cloud</span>
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', flexDirection: 'row' , gap: 8, alignItems: 'center'}}>
              <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0}}><img src="../assets/colored-icons/icons8-purple-sphere-48.png" alt="Refresh" style={{height: 16}}/></button>
              <span style={{ fontSize: "20px" }}>Tags</span>
            </div>
          </div>
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'row', alignItems: 'center'}}>
            <div style={{display: 'flex', flexDirection: 'row', gap: 12}}>
              <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0}}><img src="../assets/outlined-icons/icons8-settings-24.png" alt="Refresh" style={{height: 20}}/></button>
              <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0}}><img src="../assets/outlined-icons/icons8-automation-24.png" alt="Refresh" style={{height: 20}}/></button>
            </div>
            <div style={{marginLeft: 'auto'}}>
              <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', display: 'flex', padding: 0}}><img src="../assets/outlined-icons/icons8-bug-24.png" alt="Refresh" style={{height: 20}}/></button>
            </div>
          </div>
        </div> */}
        <Sidebar />
        <MainView />
        {/* <div className='main-view' style={{ display: 'flex', flexDirection: 'row', padding: '0px', width: '83%', height: '100%' }}>
          {[1, 2].map(col => (
            <FileColumn
              key={col}
              colNum={col as 1 | 2}
              state={columns[col as 1 | 2]}
              enterDir={enterDir}
              goUp={goUp}
              toggleSelect={toggleSelect}
              pickFolder={pickFolder}
            />
          ))}
        </div> */}
      </main>
    </div>
  )
}