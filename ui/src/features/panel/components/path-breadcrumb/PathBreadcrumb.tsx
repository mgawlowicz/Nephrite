import React, { useMemo, useState } from "react";
import styles from "./path-breadcrumb.module.css";
import CaretRightIcon from "/assets/outlined-icons/new-icons/caret-right-fill.svg?react";
import HouseIcon from "/assets/outlined-icons/new-icons/house-fill.svg?react";
import PenIcon from "/assets/outlined-icons/new-icons/pen.svg?react";
import { useAppStore } from "../../../../store/useAppStore";

interface Props {
  path: string;
  maxVisible?: number;
  onNavigate: (path: string) => void;
}

export const PathBreadcrumb: React.FC<Props> = ({
  path,
  maxVisible = 3,
  onNavigate,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(path);
  const [open, setOpen] = useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const connections = useAppStore((s) => s.connections);
  const collections = useAppStore((s) => s.collections);

  const parts = useMemo(() => {
    if (!path) return [];

    // FTP Path Handling
    if (path.startsWith("ftp://")) {
      const pathWithoutScheme = path.slice(6);
      const segments = pathWithoutScheme.split("/").filter(Boolean);
      if (segments.length === 0) return ["FTP"];

      const connId = segments[0];
      const rest = segments.slice(1);

      const conn = connections.find((c) => c.id === connId);
      const rootLabel = conn ? `FTP: ${conn.label}` : `FTP: ${connId}`;

      return [rootLabel, ...rest];
    }

    if (path.startsWith("vfs://collection/")) {
      const id = path.slice(17);
      const col = collections.find((c) => c.id === id);
      return [col ? col.label : "Collection"];
    }

    const isWindows = /^[A-Z]:/.test(path);
    const sep = isWindows ? "\\" : "/";

    // Normalizacja separatorów
    const normalized = path.replace(/\//g, sep);

    const raw = normalized.split(sep).filter(Boolean);

    if (isWindows) {
      // Pierwszy segment = dysk (np. "C:")
      const drive = raw[0].endsWith(":") ? raw[0] : raw[0].replace(/[:\\\\]/g, "") + ":";
      return [drive, ...raw.slice(1)];
    }

    // Linux/Mac: pierwszy segment = "/"
    return ["/", ...raw];
  }, [path, connections, collections]);

  const hidden = parts.length > maxVisible ? parts.slice(0, -maxVisible) : [];
  const visible = parts.slice(-maxVisible);


  const buildPath = (index: number) => {
    if (path.startsWith("ftp://")) {
      const pathWithoutScheme = path.slice(6);
      const segments = pathWithoutScheme.split("/").filter(Boolean);
      const connId = segments[0];

      if (index === 0) {
        return `ftp://${connId}/`;
      }

      // Reconstruct rest of the path
      // parts[0] is rootLabel, parts[1] is segments[1], ...
      const restSegments = parts.slice(1, index + 1);
      return `ftp://${connId}/${restSegments.join("/")}`;
    }

    if (path.startsWith("vfs://collection/")) {
      const id = path.slice(17);
      return `vfs://collection/${id}`;
    }

    const isWindows = /^[A-Z]:/.test(path);
    const sep = isWindows ? "\\" : "/";

    if (isWindows) {
      // ✅ Jeśli klikamy pierwszy segment (dysk), zwracamy tylko "C:\"
      if (index === 0) {
        return parts[0] + "\\"; // np. "D:\"
      }
      return parts.slice(0, index + 1).join(sep);
    }

    // ✅ Linux/Mac
    return index === 0 ? "/" : parts.slice(1, index + 1).join(sep);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      onNavigate(inputValue);
      setIsEditing(false);
    } else if (e.key === "Escape") {
      setInputValue(path);
      setIsEditing(false);
    }
  };

  const startEditing = () => {
    setInputValue(path);
    setIsEditing(true);
  };

  React.useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
        setIsEditing(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);


  return (
    <div className={styles.breadcrumb} ref={wrapperRef}>
      {isEditing ? (
        <input
          ref={inputRef}
          type="text"
          className={styles.pathInput}
          value={inputValue}
          onChange={(e) => { setInputValue(e.target.value); }}
          onKeyDown={handleKeyDown}
          onBlur={() => { setIsEditing(false); }}
        />
      ) : (
        <>
          {/* Home icon – always first */}
          <span className={styles.homeBtn} onClick={() => { onNavigate(""); }} title="Home">
            <HouseIcon />
          </span>
          <CaretRightIcon className={styles.separator} />
          {hidden.length > 0 && (
            <div className={styles.dropdownWrapper}>
              <span
                onClick={() => { setOpen((o) => !o); }}
                className={styles.dropdownTrigger}
              >
                …
              </span>

              {open && (
                <div className={styles.dropdownMenu}>
                  {hidden.map((p, i) => (
                    <div
                      key={i}
                      onClick={() => {
                        onNavigate(buildPath(i));
                        setOpen(false);
                      }}
                      className={styles.dropdownItem}
                    >
                      {p}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {visible.map((p, i) => {
            const index = parts.length - visible.length + i;

            return (
              <React.Fragment key={index}>
                {(hidden.length > 0 || i > 0) && (
                  <CaretRightIcon className={styles.separator} />
                )}

                <span
                  onClick={() => { onNavigate(buildPath(index)); }}
                  className={`${styles.segment} ${index === parts.length - 1 ? styles.activeSegment : ""}`}
                >
                  {p}
                </span>
              </React.Fragment>
            );
          })}

          <span className={styles.editBtn} title="Click to edit path" onClick={startEditing}>
            <PenIcon />
          </span>
        </>
      )}
    </div>
  );
};

