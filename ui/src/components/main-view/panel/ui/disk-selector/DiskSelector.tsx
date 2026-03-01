import React from "react";
import { useAppStore } from "../../../../../store/useAppStore";
import { setPanelPath } from "../../../../../ipc/commands";
import styles from "./disk-selector.module.css";
import { formatBytes } from "../../../../../utils/formatters";

// SVGR Icons
import HardDriveIcon from "/assets/outlined-icons/new-icons/hard-drive-fill.svg?react";
import UsbIcon from "/assets/outlined-icons/new-icons/usb-fill.svg?react";
import CaretDownIcon from "/assets/outlined-icons/new-icons/caret-down-fill.svg?react";
import GridIcon from "/assets/outlined-icons/grid.svg?react";
import ListIcon from "/assets/outlined-icons/list.svg?react";
import DatabaseIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react";

interface DiskSelectorProps {
    panelId: "left" | "right";
}

export const DiskSelector: React.FC<DiskSelectorProps> = ({ panelId }) => {
    const disks = useAppStore((state) => state.disks);
    const [showMenu, setShowMenu] = React.useState(false);
    const wrapperRef = React.useRef<HTMLDivElement>(null);


    const connections = useAppStore((state) => state.connections);

    const panel = useAppStore((state) =>
        panelId === "left" ? state.leftPanel : state.rightPanel
    );

    const isFtp = panel.path.startsWith("ftp://");
    const currentDisk = !isFtp ? disks.find((d) => panel.path.startsWith(d.mount_point)) : null;

    let currentLabel = "Select Disk";
    let isVfs = false;
    let colIcon = null;
    let colColor = "currentColor";

    if (panel.path.startsWith("vfs://collection/")) {
        isVfs = true;
        const colId = panel.path.slice(17);
        const col = useAppStore.getState().collections.find(c => c.id === colId);
        if (col) {
            currentLabel = col.label;
            colIcon = col.icon;
            colColor = col.color || "currentColor";
        } else {
            currentLabel = "Collection";
        }
    } else if (isFtp) {
        // ... (existing logic)
        const pathWithoutScheme = panel.path.slice(6);
        const segments = pathWithoutScheme.split("/").filter(Boolean);
        const connId = segments[0];
        const conn = connections.find(c => c.id === connId);
        currentLabel = conn ? `FTP: ${conn.label}` : `FTP: ${connId}`;
    } else if (currentDisk) {
        currentLabel = `${currentDisk.removable ? "USB" : "Disk"} (${currentDisk.short_label})`;
    }


    const handleSelectDisk = async (mount: string) => {
        await setPanelPath(panelId, mount, panel.sortKey, panel.sortDir);
        setShowMenu(false);
    };


    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
                setShowMenu(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    const viewMode = panel.viewMode;
    const setViewMode = useAppStore((s) => s.setViewMode);

    return (

        <div className={styles.selectorRow} ref={wrapperRef}>
            <div className={styles.diskInfo}>
                {/* Przycisk wyboru dysku */}
                <button
                    className={`${styles.selectorBtn} ${showMenu ? styles.active : ""} ${isVfs ? styles.disabled : ""}`}
                    onClick={() => {
                        if (!isVfs) setShowMenu(!showMenu);
                    }}
                    style={isVfs ? { cursor: 'default' } : {}}
                    disabled={isVfs}
                >
                    {/* Ikona dysku */}
                    <span className={styles.name}>
                        {isVfs ? (
                            colIcon ? (
                                <div
                                    className={styles.diskIcon}
                                    style={{
                                        backgroundColor: colColor,
                                        WebkitMaskImage: `url(${colIcon})`,
                                        maskImage: `url(${colIcon})`,
                                        WebkitMaskRepeat: "no-repeat",
                                        maskRepeat: "no-repeat",
                                        WebkitMaskSize: "contain",
                                        maskSize: "contain",
                                        width: "16px",
                                        height: "16px",
                                        display: "inline-block"
                                    }}
                                />
                            ) : (
                                <DatabaseIcon className={styles.diskIcon} />
                            )
                        ) : isFtp ? (
                            <DatabaseIcon
                                className={styles.diskIcon}
                                style={{ filter: "invert(63%) sepia(87%) saturate(2227%) hue-rotate(301deg) brightness(97%) contrast(92%)" }}
                            />
                        ) : currentDisk?.removable ? (
                            <UsbIcon className={styles.diskIcon} />
                        ) : (
                            <HardDriveIcon className={styles.diskIcon} />
                        )}

                        {/* Nazwa dysku lub placeholder */}
                        <span>
                            {currentLabel}
                        </span>
                    </span>


                    {/* Ikona strzałki */}
                    {!isVfs && (
                        <CaretDownIcon
                            className={`${styles.arrowIcon} ${showMenu ? styles.arrowUp : ""}`}
                        />
                    )}

                    {/* Dropdown z listą dysków i połączeń */}
                    {!isVfs && showMenu && (
                        <ul className={styles.dropdownMenu}>
                            <div className={styles.dropdownSection}>Local Disks</div>
                            {disks.map((disk) => (
                                <li
                                    key={disk.mount_point}
                                    onClick={() => handleSelectDisk(disk.mount_point)}
                                    className={`${styles.dropdownItem} ${currentDisk?.mount_point === disk.mount_point ? styles.activeItem : ""
                                        }`}
                                >
                                    <div className={styles.dropdownItemContent}>
                                        {disk.removable ? (
                                            <UsbIcon className={styles.diskIcon} />
                                        ) : (
                                            <HardDriveIcon className={styles.diskIcon} />
                                        )}
                                        <span className={styles.diskName}>
                                            {disk.removable
                                                ? `USB (${disk.short_label})`
                                                : `Disk (${disk.short_label})`}
                                        </span>
                                    </div>
                                    <span className={styles.spaceLabel}>
                                        {formatBytes(disk.available_space)} free
                                    </span>
                                </li>
                            ))}

                            {connections.length > 0 && (
                                <>
                                    <div className={styles.dropdownSection} style={{ marginTop: '4px', borderTop: '1px solid var(--border-color)', paddingTop: '4px' }}>FTP Connections</div>
                                    {connections.map((conn) => (
                                        <li
                                            key={conn.id}
                                            onClick={() => handleSelectDisk(`ftp://${conn.id}/`)}
                                            className={`${styles.dropdownItem} ${panel.path.startsWith(`ftp://${conn.id}`) ? styles.activeItem : ""}`}
                                        >
                                            <div className={styles.dropdownItemContent}>
                                                <DatabaseIcon
                                                    className={styles.diskIcon}
                                                    style={{ filter: "invert(63%) sepia(87%) saturate(2227%) hue-rotate(301deg) brightness(97%) contrast(92%)" }}
                                                />
                                                <span className={styles.diskName}>
                                                    {conn.label}
                                                </span>
                                            </div>
                                            <span className={styles.spaceLabel}>
                                                FTP
                                            </span>
                                        </li>
                                    ))}
                                </>
                            )}
                        </ul>
                    )}
                </button>

                {/* Wolne miejsce obok przycisku */}
                {!isFtp && currentDisk && (
                    <span className={styles.spaceLabel}>
                        {formatBytes(currentDisk.available_space)} free
                    </span>
                )}
            </div>
            <div className={styles.viewMode}>
                <button onClick={() => setViewMode(panelId, "grid")} disabled={viewMode === "grid"}>
                    <GridIcon className={styles.viewModeIcon} />
                </button>
                <button onClick={() => setViewMode(panelId, "list")} disabled={viewMode === "list"}>
                    <ListIcon className={styles.viewModeIcon} />
                </button>
            </div>
        </div>

    );
};

