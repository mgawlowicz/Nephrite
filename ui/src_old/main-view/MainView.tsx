import './css/MainView.css'
import React from 'react';
import { Columns } from './Column';

interface FileItem {
  path: string;
  is_dir: boolean;
  name: string;
  ext?: string;
  size: number;
  modified?: number;
}

interface MainViewProps {
    columns: Record<number, FileItem[]>;
    currentPaths: Record<number, string>;
    onSelectDir: (path: string, col: number) => void;
    onGoUp: (col: number) => void;
}

export const MainView: React.FC<MainViewProps> = ({ columns, currentPaths, onSelectDir, onGoUp }) => {
  return (
    <div className='main-view'>
      {Object.entries(columns).map(([colIndex, files]) => (
        <Columns
          key={colIndex}
          files={files}
          col={Number(colIndex)}
          currentPath={currentPaths[Number(colIndex)] || ""}
          onSelectDir={onSelectDir}
          onGoUp={onGoUp}
        />
      ))}
    </div>
  );
};


export default MainView;
