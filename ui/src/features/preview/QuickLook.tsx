import React, { useEffect } from 'react';
import { useAppStore } from '../../store/useAppStore';
import styles from './QuickLook.module.css';

const FilePreviewer = React.lazy(() =>
    import('./FilePreviewer').then((m) => ({ default: m.FilePreviewer }))
);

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
                    <React.Suspense fallback={<div style={{ padding: 24 }}>Loading preview...</div>}>
                        <FilePreviewer entry={entry} />
                    </React.Suspense>
                </div>
            </div>
        </div>
    );
};
