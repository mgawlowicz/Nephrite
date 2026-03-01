import React from 'react';
import './css/WindowControls.css';
import { getCurrentWindow } from '@tauri-apps/api/window';

export const WindowControls: React.FC = () => {
    const win = getCurrentWindow();

    return (
        <>
            <button onClick={() => win.minimize()} className='window-btn'>
                <img src="../assets/outlined-icons/icons8-minus-24.png" alt="Minimalize"/>
            </button>
            <button onClick={() => win.toggleMaximize()} className='window-btn'>
                <img src="../assets/outlined-icons/icons8-rounded-square-24.png" alt="Maximize"/>
            </button>
            <button onClick={() => win.close()} className='window-btn'>
                <img src="../assets/outlined-icons/icons8-cross-24.png" alt="Close"/>
            </button>
        </>
    );            
};
