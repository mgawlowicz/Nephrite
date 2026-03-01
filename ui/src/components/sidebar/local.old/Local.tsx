
import React from "react";
import { useAppStore } from "../../../store/useAppStore";
import { setPanelPath } from "../../../ipc/commands";
import styles from "./local.module.css";

interface DirectoryEntry {
  name: string;
  name_no_ext: string;
  ext: string;
  path: string;
  is_dir: boolean;
  size: number;
  modified: number;
  restricted: boolean;
}

export const Local: React.FC = () => {
  const theme = useAppStore((state) => state.theme);
  const disks = useAppStore((state) => state.disks);
  const { leftPanel, rightPanel } = useAppStore();


  const loadDirectoryForTree = useAppStore((s) => s.loadDirectoryForTree);
  const togglePathExpanded = useAppStore((s) => s.togglePathExpanded);
  const directoryTree = useAppStore((s) => s.directoryTree);
  const expandedPaths = useAppStore((s) => s.expandedPaths);
  const collapseOther = useAppStore(s => s.collapseOther);


  const handleClick = async (mount: string, event: React.MouseEvent) => {
    const panelId = event.ctrlKey ? "right" : "left";
    const panel = panelId === "left" ? leftPanel : rightPanel;


    if (panel.path === mount) {
      useAppStore.getState().setPanel(panelId, {
        ...panel,
        path: "",
        entries: [],
      });
      return;
    }


    await setPanelPath(panelId, mount);
  };

  const getDiskLabel = (mount: string) => {
    const labels: string[] = [];
    if (leftPanel.path === mount) labels.push("1");
    if (rightPanel.path === mount) labels.push("2");
    return labels.length > 0 ? labels.join(", ") : null;
  };

  const getDirLabel = (path: string) => {
    const labels: string[] = [];
    if (leftPanel.path === path) labels.push("1");
    if (rightPanel.path === path) labels.push("2");
    return labels.length > 0 ? labels.join(", ") : null;
  };


  const handleExpand = async (path: string) => {
    collapseOther(path);

    const willExpand = !expandedPaths[path];
    togglePathExpanded(path);

    if (willExpand) {
      await loadDirectoryForTree(path);
    }
  };



  const renderNode = (entry: DirectoryEntry, depth = 0) => {
    const isExpanded = expandedPaths[entry.path];
    const children = directoryTree[entry.path];
    const isActive = leftPanel.path === entry.path || rightPanel.path === entry.path;
    const marginLeft = 40 + depth * 24;;



    return (
      <li key={entry.path}>
        <div
          className={`${styles.childItemRow} ${isActive ? styles.active : ""}`}
          style={{ marginLeft: `${marginLeft}px` }}
          onClick={(e) => {
            e.stopPropagation();
            handleClick(entry.path, e);
          }}
        >
          <img src="/assets/colored-icons/ext/icons8-folder.svg" alt="" />

          <span className={styles.folderName} title={entry.name}>{entry.name}</span>

          <div className={styles.selectionAndExpand}>
            {getDirLabel(entry.path) && (
              <span className={styles.selectionLabel}>
                {getDirLabel(entry.path)}
              </span>
            )}

            <span
              className={styles.arrowContainer}
              onClick={(e) => {
                e.stopPropagation();
                handleExpand(entry.path);
              }}
            >
              <img
                src="/assets/outlined-icons/caret-down.svg"
                alt=""
                className={`${styles.arrowIcon} ${isExpanded ? styles.arrowDown : ""}`}
              />
            </span>
          </div>
        </div>

        {isExpanded && children && (
          <ul className={styles.childList}>
            {children
              .filter((c) => c.is_dir)
              .map((c) => renderNode(c, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div>
      <div className={`${styles.label} ${theme === "dark" ? styles.dark : styles.light}`}>
        <img
          src="/assets/colored-icons/circle-fill-orange.svg"
          alt="Orange dot"
        />
        <span>Local</span>
      </div>
      <ul className={`${styles.ul} ${theme === "dark" ? styles.dark : styles.light}`}>
        {disks.map((d) => (
          <li key={d.mount_point} onClick={(e) => { handleClick(d.mount_point, e) }}>
            <div
              className={
                `${styles.itemRow} ${leftPanel.path === d.mount_point || rightPanel.path === d.mount_point
                  ? styles.active
                  : ""
                }`
              }
            >
              <img
                src={
                  d.removable
                    ? "/assets/colored-icons/icons8-usb-48.png"
                    : "/assets/colored-icons/icons8-ssd-48.png"
                }
                alt={d.short_label}
              />
              <span>
                {d.removable ? `USB (${d.short_label})` : `Disk (${d.short_label})`}
              </span>
              <div className={styles.selectionAndExpand}>
                {getDiskLabel(d.mount_point) && (
                  <span className={styles.selectionLabel}>{getDiskLabel(d.mount_point)}</span>
                )}
                <span
                  className={styles.arrowContainer}
                  onClick={(e) => {
                    e.stopPropagation(); // ← ważne, żeby nie aktywować panelu
                    handleExpand(d.mount_point);
                  }}
                >
                  <img
                    src="/assets/outlined-icons/caret-down.svg"
                    alt="arrow"
                    className={`${styles.arrowIcon} ${expandedPaths[d.mount_point] ? styles.arrowDown : ""}`}
                  />
                </span>
              </div>
            </div>
            {expandedPaths[d.mount_point] && directoryTree[d.mount_point] && (
              <ul className={styles.childList}>
                {directoryTree[d.mount_point]
                  .filter((x) => x.is_dir)
                  .map((entry) => renderNode(entry))}
              </ul>
            )}
          </li>
        ))}
        {/* <li
          key="add-remote"
          onClick={() => console.log("TODO: Show FTP modal")}
          className={`${styles.addBtn} ${theme === 'dark' ? styles.dark : styles.light}`}
        >
          <img
            src="/assets/outlined-icons/plus.svg"
            alt="Add"
          />
          <span>Add Remote Disk</span>
        </li> */}
      </ul>
    </div>
  );
};
