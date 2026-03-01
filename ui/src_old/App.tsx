import Header from "./header/Header"
import MainView from "./main-view/MainView"
import Sidebar from "./sidebar/Sidebar"
import { invoke } from "@tauri-apps/api/core"
import { useState, useEffect } from "react"
//import { startWatchDir, stopWatchDir, FsChangePayload } from './store/fsWatcher';
import { startWatchDir, listDir } from "./bridge/api";

interface FileItem {
  path: string;
  is_dir: boolean;
  name: string;
  ext?: string;
  size: number;
  modified?: number;
}


type FsChangePayload = {
  dir: string;
  kind: "added" | "removed" | "modified" | "renamed";
  path: string;
  isDir: boolean;
  oldPath?: string;
};


export const App: React.FC = () => {
    const [columns, setColumns] = useState<Record<number, FileItem[]>>({});
    const [currentPaths, setCurrentPaths] = useState<Record<number, string>>({});

    const [watchDir, setWatchDir] = useState<string | null>(null);
    

    useEffect(() => {
        const dir = "C:/"; // katalog do obserwacji

        let interval: number | undefined;

        const unlisten = startWatchDir(dir);

        // 2) cykliczny refresh co 3 sekundy
        interval = window.setInterval(async () => {
            const snapshot = await listDir(dir);
        }, 3000);

        return () => {
            if (interval) clearInterval(interval);
        };
    }, []);

    const fetchDir = async (path: string, col: number) => {
        try {
            const result = await invoke<FileItem[]>('list_dir', { path });

            const formatted: FileItem[] = result.map((file) => ({
            path: file.path,
            is_dir: file.is_dir,
            name: file.name,
            ext: file.ext,
            size: file.size,
            modified: file.modified,
            }));

            setColumns((prev) => ({ ...prev, [col]: formatted }));
            setCurrentPaths((prev) => ({ ...prev, [col]: path }));
        } catch (err) {
            console.error(err);
        }
    };

    const handleSelectDrive = (path: string, col: number) => {
        fetchDir(path, col);
    };

    const goUp = async (col: number) => {
        const currentPath = currentPaths[col];
        if (!currentPath) return;

        try {
            const parentPath = await invoke<string | null>("parent_dir", { path: currentPath });
            if (!parentPath) return;

           //handleSelectDir(parentPath, col);
        } catch (err) {
            console.error(err);
        }
    };
    

    return (
        <div style={{ fontFamily: "Inter, system-ui, sans-serif", display: 'flex', flexDirection: 'column', height: "100vh"}}>
            <Header />
            <main style={{ display: 'flex', height: 'calc(100vh - 56px)'}}>
                <Sidebar onSelectDrive={handleSelectDrive} />
                <MainView columns={columns} currentPaths={currentPaths} onSelectDir={} onGoUp={goUp} />
            </main>
        </div>    
    )
};

export default App;