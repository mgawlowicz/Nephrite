import React from 'react';
import './css/Sidebar.css';
import { DevicesList } from './DevicesList';
import { LocalList } from './LocalList';
import { CloudList } from './CloudList';
import { TagsList } from './TagsList';

interface LocalListProps {
  onSelectDrive: (path: string, col: number) => void;
}

const Sidebar: React.FC<LocalListProps> = ({ onSelectDrive }) => {
  return (
    <aside className='aside'>
        <div className='list'>
            <DevicesList />
        </div>
        <div className='list'>
            <LocalList onSelectDrive={onSelectDrive}  />
        </div>
        <div className='list'>
            <CloudList />
        </div>
        <div className='list'>
            <TagsList />
        </div>
    </aside>
  );
};

export default Sidebar;
