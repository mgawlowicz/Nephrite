import React from "react";
import styles from "./panel-header.module.css";
import CaretDownIcon from "/assets/outlined-icons/new-icons/caret-down-fill.svg?react";

interface PanelHeaderProps {
  sortKey: "name" | "type" | "size" | "modified";
  sortDir: "asc" | "desc";
  onSortChange: (key: "name" | "type" | "size" | "modified") => void;
}

export const PanelHeader: React.FC<PanelHeaderProps> = ({
  sortKey,
  sortDir,
  onSortChange,
}) => {
  const renderSortIcon = (key: string) => {
    if (sortKey !== key) return <CaretDownIcon style={{ rotate: "180deg" }} className={styles.sortIcon} />;
    return sortDir === "asc"
      ? <CaretDownIcon style={{ rotate: "180deg" }} className={styles.sortIcon} />
      : <CaretDownIcon className={styles.sortIcon} />;
  };


  return (
    <div className={styles.headerRow}>
      <div
        className={`${styles.headerName} ${sortKey === "name" ? styles.active : ""}`}
        onClick={() => onSortChange("name")}
      >
        <span>Name</span>
        {renderSortIcon("name")}
      </div>
      <div
        className={`${styles.headerExt} ${sortKey === "type" ? styles.active : ""}`}
        onClick={() => onSortChange("type")}
      >
        <span>Type</span>
        {renderSortIcon("type")}
      </div>
      <div
        className={`${styles.headerSize} ${sortKey === "size" ? styles.active : ""}`}
        onClick={() => onSortChange("size")}
      >
        <span>Size</span>
        {renderSortIcon("size")}
      </div>
      <div
        className={styles.headerOwner}
        style={{ cursor: 'default' }}
      >
        <span>Owner</span>
      </div>
      <div
        className={styles.headerPermissions}
        style={{ cursor: 'default' }}
      >
        <span>Permissions</span>
      </div>
      <div
        className={styles.headerCreated}
        style={{ cursor: 'default' }}
      >
        <span>Created</span>
        {renderSortIcon("created")}
      </div>
      <div
        className={`${styles.headerModified} ${sortKey === "modified" ? styles.active : ""}`}
        onClick={() => onSortChange("modified")}
      >
        <span>Modified</span>
        {renderSortIcon("modified")}
      </div>
    </div>

  );
};
