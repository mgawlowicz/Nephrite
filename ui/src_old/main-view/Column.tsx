import React from 'react';
import './css/Column.css'
import { PathBreadcrumb } from './PathBreadcrumb';

interface FileItem {
    path: string;
    is_dir: boolean;
    name: string;
    ext?: string;
    size: number;
    modified?: number;
}

interface ColumnsProps {
    files: FileItem[];
    col: number;
    currentPath: string;
    onSelectDir: (path: string, col: number) => void;
    onGoUp: (col: number) => void;
}

export const Columns: React.FC<ColumnsProps> = ({ files, col, currentPath, onSelectDir, onGoUp }) => {
    function getFileIcon(ext?: string) {
    if (!ext) return "../assets/colored-icons/ext/icons8-folder-48.png";

    const categoryMap: Record<string, string[]> = {
        document: ["txt", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx"],
        image: ["png", "jpg", "jpeg", "gif", "bmp", "svg"],
        audio: ["mp3", "wav", "flac"],
        video: ["mp4", "avi", "mkv", "mov"],
        archive: ["zip", "rar", "7z", "tar", "gz"],
        code: ["js", "ts", "html", "css", "json", "py", "java", "c", "cpp"],
        exe: ["exe"]
    };

    const iconPathMap: Record<string, string> = {
        document: "../assets/colored-icons/ext/icons8-document-48.png",
        image: "../assets/colored-icons/ext/icons8-image-48.png",
        audio: "../assets/colored-icons/ext/icons8-audio-48.png",
        video: "../assets/colored-icons/ext/icons8-video-48.png",
        archive: "../assets/colored-icons/ext/icons8-archive-48.png",
        code: "../assets/colored-icons/ext/icons8-code-48.png",
        exe: "../assets/colored-icons/ext/icons8-exe-48.png",
    };

    ext = ext.toLowerCase();

    for (const [category, exts] of Object.entries(categoryMap)) {
        if (exts.includes(ext)) {
        return iconPathMap[category];
        }
    }

    return "../assets/colored-icons/ext/icons8-file-48.png";
    }

    function formatSize(bytes?: number) {
        if (!bytes) return "0B";
        const units = ["B", "KB", "MB", "GB", "TB"];
        let i = 0;
        let size = bytes;

        while (size >= 1024 && i < units.length - 1) {
            size /= 1024;
            i++;
        }

        return `${size.toFixed(1)}${units[i]}`;
    }

    function formatDate(modified?: number) {
        if (!modified) return "-"; // brak daty
        const date = new Date(modified * 1000); // zamiana sekund na milisekundy
        const day = String(date.getDate()).padStart(2, "0");
        const month = String(date.getMonth() + 1).padStart(2, "0"); // miesiące od 0
        const year = date.getFullYear();
        return `${day}-${month}-${year}`;
    }

    return (
        <div className='column'>
            <div className='pathbreadcrumb'>
            <PathBreadcrumb
                path={currentPath}
                onNavigate={(p) => onSelectDir(p , col)}
            />
            </div>
            <div className='labels'>
                <span>Name</span>
                <span className='ext'>Type</span>
                <span className='size'>Size</span>
                <span className='modified'>Modified</span>
            </div>
            <ul className='list-dir'>
                <li onDoubleClick={() => onGoUp(col)}>
                    <div className='list-dir_name'>
                        <img src='../assets/outlined-icons/icons8-arrow-up-24.png' alt='goUp'/>
                        <span>..</span>
                    </div>
                </li>
                {files.map((file, i) => (
                <li key={i} onDoubleClick={() => file.is_dir && onSelectDir(file.path, col)}>
                        <div className='list-dir_name'>
                            <img src={getFileIcon(file.ext)} alt={file.ext || "File"}/>
                            <span>{file.name}</span>
                        </div>
                        <span className='ext'>{file.ext}</span>
                        <span className='size'>{!file.is_dir ? formatSize(file.size) : ""}</span>
                        <span className='modified'>{formatDate(file.modified)}</span>
                </li>
                ))}
            </ul>
        </div>
    );
};
