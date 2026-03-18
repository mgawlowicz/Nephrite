import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import styles from "./window-controls.module.css";

export const WindowControls: React.FC = () => {
    const win = getCurrentWindow();
    const [isMaximized, setIsMaximized] = React.useState(false);

    React.useEffect(() => {
        void win.isMaximized().then(setIsMaximized);

        const unlistenPromise = win.onResized(() => {
            void win.isMaximized().then(setIsMaximized);
        });

        return () => {
            void unlistenPromise.then((fn) => { fn(); });
        };
    }, [win]);

    return (
        <>
            <button
                onClick={() => { void win.minimize(); }}
                className={styles.windowBtn}
                aria-label="Minimize window"
            >
                <img src="/assets/outlined-icons/new-icons/minus.svg" alt="Minimize" />
            </button>

            <button
                onClick={() => { void win.toggleMaximize(); }}
                className={styles.windowBtn}
                aria-label={isMaximized ? "Restore window" : "Maximize window"}
            >
                <img
                    src={
                        isMaximized
                            ? "/assets/outlined-icons/new-icons/cards.svg"
                            : "/assets/outlined-icons/new-icons/rectangle.svg"
                    }
                    alt={isMaximized ? "Restore" : "Maximize"}
                />
            </button>

            <button
                onClick={() => { void win.close(); }}
                className={`${styles.windowBtn} ${styles.closeBtn}`}
                aria-label="Close window"
            >
                <img src="/assets/outlined-icons/new-icons/x.svg" alt="Close" />
            </button>
        </>
    );
};
