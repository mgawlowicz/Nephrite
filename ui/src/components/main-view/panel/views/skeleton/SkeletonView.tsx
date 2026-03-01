
import React from 'react';
import styles from './skeleton.module.css';

interface SkeletonViewProps {
    viewMode: 'list' | 'grid';
    count?: number;
}

export const SkeletonView: React.FC<SkeletonViewProps> = ({ viewMode, count = 14 }) => {
    const items = Array.from({ length: count });

    if (viewMode === 'list') {
        return (
            <div className={styles.listContainer}>
                {items.map((_, i) => (
                    <div key={i} className={styles.listItem}>
                        {/* Col 1: icon + name (5fr) */}
                        <div className={styles.nameCell}>
                            <div className={styles.icon} />
                            <div className={styles.name} />
                        </div>
                        {/* Col 2: type (1.5fr) */}
                        <div className={styles.type} />
                        {/* Col 3: size (1.5fr) */}
                        <div className={styles.size} />
                        {/* Col 4: date (2fr) */}
                        <div className={styles.date} />
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className={styles.gridContainer}>
            {items.map((_, i) => (
                <div key={i} className={styles.gridItem}>
                    <div className={styles.thumbnail} />
                    <div className={styles.gridName} />
                </div>
            ))}
        </div>
    );
};
