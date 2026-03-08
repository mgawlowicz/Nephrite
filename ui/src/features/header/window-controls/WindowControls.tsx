import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import styles from "./window-controls.module.css";

export const WindowControls: React.FC = () => {
    const win = getCurrentWindow();
    const [isMaximized, setIsMaximized] = React.useState(false);

    React.useEffect(() => {
        win.isMaximized().then(setIsMaximized);

        const unlisten = win.onResized(async () => {
            setIsMaximized(await win.isMaximized());
        });

        return () => {
            unlisten.then((fn) => fn());
        };
    }, []);

    return (
        <>
            <button
                onClick={() => win.minimize()}
                className={styles.windowBtn}
                aria-label="Minimize window"
            >
                <img src="/assets/outlined-icons/new-icons/minus.svg" alt="Minimize" />
            </button>

            <button
                onClick={() => win.toggleMaximize()}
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
                onClick={() => win.close()}
                className={`${styles.windowBtn} ${styles.closeBtn}`}
                aria-label="Close window"
            >
                <img src="/assets/outlined-icons/new-icons/x.svg" alt="Close" />
            </button>
        </>
    );
};
