import React from 'react';
import './css/Header.css';
import { SearchInput } from './SearchInput';
import { WindowControls } from './WindowControls';

const Header: React.FC = () => {
  return (
    <header className="header" data-tauri-drag-region>
      <div className="header-left" data-tauri-drag-region>
        {/* Przyciski nawigacyjne w przyszłości */}
      </div>
      <div className="header-center">
        <SearchInput />
      </div>
      <div className='header-right' data-tauri-drag-region>
        <WindowControls />
      </div>
    </header>
  );
};

export default Header;
