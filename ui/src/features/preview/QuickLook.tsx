import React, { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import { FilePreviewer } from './FilePreviewer';
import styles from './QuickLook.module.css';

export const QuickLook: React.FC = () => {
    const entry = useAppStore(state => state.quickLookEntry);
    const setQuickLookEntry = useAppStore(state => state.setQuickLookEntry);

    useEffect(() => {
        if (!entry) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                setQuickLookEntry(null);
            }
        };

        window.addEventListener('keydown', handleKeyDown, true);
        return () => { window.removeEventListener('keydown', handleKeyDown, true); };
    }, [entry, setQuickLookEntry]);

    if (!entry) return null;

    return (
        <div className={styles.overlay} onClick={() => { setQuickLookEntry(null); }}>
            <div className={styles.modal} onClick={e => { e.stopPropagation(); }}>
                <div className={styles.header}>
                    <span className={styles.title}>{entry.name}</span>
                    <span className={styles.closeHint}>Press Space or Esc to close</span>
                </div>
                <div className={styles.content}>
                    <FilePreviewer entry={entry} />
                </div>
            </div>
        </div>
    );
};
