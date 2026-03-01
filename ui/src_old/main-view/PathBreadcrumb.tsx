
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import "./css/PathBreadcrumb.css";

export type PathBreadcrumbProps = {
  path: string;
  onNavigate?: (path: string) => void;
  /** Proporcja wypełnienia dostępnej szerokości, po przekroczeniu której kompresujemy środek (domyślnie 0.8 = 80%). */
  fillRatio?: number; // NEW
};


function isWindowsPath(path: string): boolean {
  if (!path) return false;
  return /^[A-Za-z]:/.test(path) || path.startsWith("\\\\") || path.includes("\\");
}


export const PathBreadcrumb: React.FC<PathBreadcrumbProps> = ({
  path,
  onNavigate,
  fillRatio = 0.9, // NEW
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  const [visibleIndices, setVisibleIndices] = useState<number[]>([]);
  const [crumbWidths, setCrumbWidths] = useState<number[]>([]);
  const [sepWidth, setSepWidth] = useState<number>(16); // fallback
  const [ready, setReady] = useState(false);

  const isWindows = useMemo(() => isWindowsPath(path), [path]);
  const parts = useMemo(() => splitPath(path), [path]);

  // Nawigacja defensywna
  const navigate = (target: string) => {
    try {
      onNavigate?.(target);
    } catch (err) {
      console.error("onNavigate error:", err);
    }
  };

  // Pomiar szerokości crumbów i separatora w ukrytym, ale renderowanym w DOM kontenerze
  useLayoutEffect(() => {
    const measureEl = measureRef.current;
    if (!measureEl) return;

    const crumbEls = Array.from(measureEl.querySelectorAll<HTMLButtonElement>(".crumb"));
    const sepEl = measureEl.querySelector<HTMLSpanElement>(".separator.measure");

    const widths = crumbEls.map((el) => el.getBoundingClientRect().width);
    const sepW = sepEl ? sepEl.getBoundingClientRect().width : sepWidth;

    setCrumbWidths(widths);
    setSepWidth(sepW);
    setReady(true);
  }, [parts.length]);

  // Obserwacja szerokości kontenera i dynamiczny layout
  useEffect(() => {
    if (!ready) return;
    const el = containerRef.current;
    if (!el) return;

    const totalWidth = (indices: number[]) =>
      indices.reduce((acc, idx) => acc + (crumbWidths[idx] || 0), 0) +
      sepWidth * Math.max(indices.length - 1, 0);

    // NEW: oblicz dostępne miejsce z uwzględnieniem paddingu i fillRatio
    const getAvailable = () => {
      const rectWidth = el.clientWidth; // zawiera padding
      const styles = getComputedStyle(el);
      const padLeft = parseFloat(styles.paddingLeft || "0");
      const padRight = parseFloat(styles.paddingRight || "0");
      const inner = Math.max(0, rectWidth - padLeft - padRight); // realna szerokość na zawartość
      const cap = Math.max(0, inner * Math.min(Math.max(fillRatio, 0.1), 1)); // 10%..100% guard
      return cap;
    };

    const computeLayout = () => {
      const available = getAvailable();
      if (available <= 0 || parts.length === 0) {
        setVisibleIndices([]);
        return;
      }

      // Start: wszystkie widoczne
      let vis = parts.map((_, i) => i);

      // Jeśli nie mieści się w cap (80% domyślnie), kompresuj: zostaw root i ostatni, usuwaj z "środka"
      const removable = vis.filter((i) => i !== 0 && i !== parts.length - 1);
      let left = 1;
      let right = parts.length - 2;
      let fromLeft = true;

      while (totalWidth(vis) > available && removable.length > 0 && left <= right) {
        const candidate = fromLeft ? left : right;
        const idxPos = vis.indexOf(candidate);
        if (idxPos !== -1) {
          vis.splice(idxPos, 1);
        }
        if (fromLeft) left++;
        else right--;
        fromLeft = !fromLeft;
      }

      setVisibleIndices([...vis].sort((a, b) => a - b));
    };

    const ro = new ResizeObserver(() => computeLayout());
    ro.observe(el);
    // Odpal raz po montażu
    computeLayout();

    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, parts, crumbWidths, sepWidth, fillRatio]); // NEW: reaguj na fillRatio

  return (
    <>
      {/* Niewidoczny wiersz pomiarowy: odtwarza wygląd crumbów i separatora */}
      <div className="breadcrumb-measure" aria-hidden="true" ref={measureRef}>
        {parts.map((p, i) => (
          <React.Fragment key={`measure-${i}-${p}`}>
            {i > 0 && (
              <span className="separator measure">
                <svg className="separator-icon" width="16" height="16" viewBox="0 0 24 24">
                  <path
                    d="M9 6l6 6-6 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
            <button type="button" className="crumb">
              {p}
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Faktyczny breadcrumb */}
      <div className="breadcrumb" ref={containerRef}>
        {visibleIndices.map((idx, i) => {
          const label = parts[idx];
          const isFirst = i === 0;

          return (
            <React.Fragment key={`crumb-${idx}-${label}`}>
              {!isFirst && (
                <span className="separator passive" aria-hidden="true" title="Separator">
                  <svg className="separator-icon" width="16" height="16" viewBox="0 0 24 24">
                    <path
                      d="M9 6l6 6-6 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
              )}

              <button
                type="button"
                className="crumb"
                onClick={() => navigate(buildPath(idx, parts, isWindows))}
                title={label}
              >
                {label}
              </button>
            </React.Fragment>
          );
        })}
      </div>
    </>
  );
};

/* =========================
   Utilsy do ścieżek
   ========================= */



function splitPath(path: string): string[] {
  if (!path) return [];

  const isWin = isWindowsPath(path);

  if (isWin) {
    const norm = path.replace(/\//g, "\\");
    if (norm.startsWith("\\\\")) {
      const segs = norm.split("\\").filter(Boolean);
      const server = segs[0] ?? "";
      const share = segs[1] ?? "";
      const root = `\\\\${server}${share ? "\\" + share : ""}`;
      const rest = segs.slice(2);
      return [root, ...rest];
    }
    if (/^[A-Za-z]:\\?$/.test(norm)) {
      // "D:" albo "D:\"
      const root = norm.endsWith("\\") ? norm.slice(0, 2) : norm; // przechowujemy "D:" jako segment
      return [root];
    }
    const segs = norm.split("\\");
    const first = segs[0];
    const rest = segs.slice(1).filter(Boolean);
    if (/^[A-Za-z]:$/.test(first)) {
      return [first, ...rest];
    }
    return [first, ...rest].filter(Boolean);
  }

  const norm = path.replace(/\\+/g, "/");
  const segs = norm.split("/").filter(Boolean);
  return ["/", ...segs];
}




function buildPath(index: number, parts: string[], isWindows: boolean): string {
  if (!parts.length) return "";

  if (!isWindows) {
    // POSIX
    return "/" + parts.slice(1, index + 1).join("/");
  }

  const root = parts[0];

  // Windows UNC: \\server\share\...
  if (root.startsWith("\\\\")) {
    const rest = parts.slice(1, index + 1);
    return [root, ...rest].join("\\");
  }

  // Windows z literą dysku
  const sep = "\\";
  if (/^[A-Za-z]:$/.test(root)) {
    if (index === 0) {
      // 👇 KLUCZOWA POPRAWKA: root dysku musi mieć trailing backslash
      return root + "\\";
    }
    return [root, ...parts.slice(1, index + 1)].join(sep);
  }

  // Windows względna (bez litery dysku i bez UNC)
  return parts.slice(0, index + 1).join(sep);
}

