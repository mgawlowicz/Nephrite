import React, { useMemo, useState } from "react";

type Props = {
  path: string;
  maxVisible?: number;
  onNavigate: (path: string) => void;
};

export const PathBreadcrumb: React.FC<Props> = ({
  path,
  maxVisible = 3,
  onNavigate,
}) => {
  const [open, setOpen] = useState(false);

  const parts = useMemo(() => {
    if (!path) return [];

    const isWindows = path.includes("\\");
    const raw = isWindows ? path.split("\\") : path.split("/");

    if (isWindows && raw[0].endsWith(":")) {
      return [raw[0], ...raw.slice(1).filter(Boolean)];
    }

    if (!isWindows) {
      return ["/", ...raw.filter(Boolean)];
    }

    return raw.filter(Boolean);
  }, [path]);

  const hidden = parts.length > maxVisible ? parts.slice(0, -maxVisible) : [];
  const visible = parts.slice(-maxVisible);

  const buildPath = (index: number) => {
    const isWindows = path.includes("\\");
    const sep = isWindows ? "\\" : "/";

    if (parts[0] === "/") {
      return "/" + parts.slice(1, index + 1).join("/");
    }

    return parts.slice(0, index + 1).join(sep);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4, position: "relative", border: "1px solid #cecece", borderRadius: 8, padding: "4px", maxWidth: '100%',  }}>
      {hidden.length > 0 && (
        <div style={{ position: "relative" }}>
          <span
            onClick={() => setOpen(o => !o)}
            onMouseEnter={e => (e.currentTarget.style.background = "#e4e4e4")}
            onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
            style={{
              cursor: "pointer",
              padding: "4px 8px",
              borderRadius: 4,
            }}
          >
            …
          </span>

          {open && (
            <div
              style={{
                position: "absolute",
                top: "100%",
                marginTop: 12,
                left: -4,
                background: "#fff",
                border: "1px solid #ccc",
                borderRadius: 8,
                padding: 4,
                zIndex: 10,
                minWidth: 160,
              }}
            >
              {hidden.map((p, i) => (
                <div
                  key={i}
                  onClick={() => {
                    onNavigate(buildPath(i));
                    setOpen(false);
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = "#e4e4e4")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                  style={{
                    padding: "4px 8px",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    borderRadius: 4,
                  }}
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
              <span
                style={{ padding: 4, borderRadius: 4 }}
                onMouseEnter={e => (e.currentTarget.style.background = "#e4e4e4")}
                onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
              >
                <button
                  style={{
                    outline: "none",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    display: "flex",
                    padding: 0,
                    height: 19,
                  }}
                >
                  <img src="../assets/outlined-icons/icons8-arrow-24.png" />
                </button>
              </span>
            )}

            <span
              onClick={() => onNavigate(buildPath(index))}
              onMouseEnter={e => (e.currentTarget.style.background = "#e4e4e4")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
              style={{
                cursor: "pointer",
                whiteSpace: "nowrap",
                padding: "4px 8px",
                borderRadius: 4,
              }}
            >
              {p}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};
