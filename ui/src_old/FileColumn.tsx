import React from "react";
import { PathBreadcrumb } from "./main-view/PathBreadcrumb";
import { DriveDropdown } from "./DriveDropdown";
import { NewButton } from "./NewButton";
import { ActionButton } from "./ActionButton";
import { invoke } from "@tauri-apps/api/core";
import { ActionButtons } from "./main-view/ActionButtons";

type DirEntryInfo = {
  name: string;
  ext: string;
  path: string;
  is_dir: boolean;
  size?: number;
  modified?: string;
};

type ColumnState = {
  currentPath: string;
  entries: DirEntryInfo[];
  selectedPaths: Set<string>;
};

function formatSize(bytes?: number) {
  if (!bytes) return "0B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let size = bytes;

  while (size >= 1024 && i < units.length - 1) {
    size /= 1024;
    i++;
  }

  return `${size.toFixed(1)}${units[i]}`;
}

function getFileIcon(ext?: string) {
  if (!ext) return "../assets/colored-icons/ext/icons8-file-48.png";

  const categoryMap: Record<string, string[]> = {
    document: ["txt", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx"],
    image: ["png", "jpg", "jpeg", "gif", "bmp", "svg"],
    audio: ["mp3", "wav", "flac"],
    video: ["mp4", "avi", "mkv", "mov"],
    archive: ["zip", "rar", "7z", "tar", "gz"],
    code: ["js", "ts", "html", "css", "json", "py", "java", "c", "cpp"],
    exe: ["exe"]
  };

  const iconPathMap: Record<string, string> = {
    document: "../assets/colored-icons/ext/icons8-document-48.png",
    image: "../assets/colored-icons/ext/icons8-image-48.png",
    audio: "../assets/colored-icons/ext/icons8-audio-48.png",
    video: "../assets/colored-icons/ext/icons8-video-48.png",
    archive: "../assets/colored-icons/ext/icons8-archive-48.png",
    code: "../assets/colored-icons/ext/icons8-code-48.png",
    exe: "../assets/colored-icons/ext/icons8-exe-48.png",
  };

  ext = ext.toLowerCase();

  for (const [category, exts] of Object.entries(categoryMap)) {
    if (exts.includes(ext)) {
      return iconPathMap[category];
    }
  }

  return "../assets/colored-icons/ext/icons8-file-48.png";
}


type Props = {
  colNum: 1 | 2;
  state: ColumnState;
  enterDir: (col: 1 | 2, path: string) => void;
  goUp: (col: 1 | 2) => void;
  toggleSelect: (
    col: 1 | 2,
    e: React.MouseEvent,
    entry: DirEntryInfo
  ) => void;
  pickFolder: () => void;
};

export const FileColumn: React.FC<Props> = ({
  colNum,
  state,
  enterDir,
  goUp,
  toggleSelect,
  pickFolder,
}) => {
  const { currentPath, entries, selectedPaths } = state;

  const selectedEntries = entries.filter(e => selectedPaths.has(e.path));
  const selectedFolders = selectedEntries.filter(e => e.is_dir).length;
  const selectedFiles = selectedEntries.filter(e => !e.is_dir).length;
  const selectedSize = selectedEntries.reduce(
    (acc, e) => acc + (e.size ?? 0),
    0
  );
  const totalFolders = entries.filter(e => e.is_dir).length;
  const totalFiles = entries.filter(e => !e.is_dir).length;

  
// --- SORT STATE & HELPERS ---
type SortKey = "name" | "type" | "size" | "modified";
type SortDir = "asc" | "desc";

const [sortKey, setSortKey] = React.useState<SortKey>("name");
const [sortDir, setSortDir] = React.useState<SortDir>("asc");

// Kliknięcie w nagłówek: zmiana klucza, drugi klik — odwraca kierunek
const handleChangeSort = (key: SortKey) => {
  setSortKey(prev => {
    if (prev === key) {
      setSortDir(d => (d === "asc" ? "desc" : "asc"));
      return prev;
    }
    setSortDir("asc");
    return key;
  });
};

// Porównywacze
const collator = React.useMemo(
  () =>
    new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    }),
  []
);


// umieść na górze komponentu FileColumn (obok sort state)

const SORT_ICON_SRC = "../assets/outlined-icons/icons8-sort-small-up-24.png";

function SortIcon({ active, dir }: { active: boolean; dir: "asc" | "desc" }) {
  return (
    <span
      style={{
        width: 16,
        height: 16,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        pointerEvents: "none",
      }}
    >
      <img
        src={SORT_ICON_SRC}
        alt=""
        aria-hidden="true"
        style={{
          height: 16,
          width: 16,
          display: "block",
          transform: active && dir === "desc" ? "rotate(180deg)" : "rotate(0deg)",
          transition: "transform 160ms ease, opacity 160ms ease",
          opacity: active ? 1 : 0.3, // 👈 zawsze widoczna, ale przygaszona gdy nieaktywna
        }}
      />
    </span>
  );
}





const compareName = (a: string, b: string) => collator.compare(a || "", b || "");

// Jeżeli chcesz, aby foldery były zawsze na górze niezależnie od sorta,
// ustaw preferFoldersFirst = true. Na razie daję false, by sort był czysty.
const preferFoldersFirst = false;

const compareType = (aIsDir: boolean, bIsDir: boolean, aExt: string, bExt: string) => {
  if (preferFoldersFirst && aIsDir !== bIsDir) return aIsDir ? -1 : 1;
  // Jeśli nie wymuszasz folderów, sortuj po typie: folder <ext> / .ext / ""
  const toTypeKey = (isDir: boolean, ext: string) =>
    isDir ? "folder" : (ext ? ext.toLowerCase() : "");
  return collator.compare(toTypeKey(aIsDir, aExt), toTypeKey(bIsDir, bExt));
};

const compareSize = (a?: number, b?: number, aIsDir?: boolean, bIsDir?: boolean) => {
  // Foldery bez rozmiaru dajemy na początek jako -1 (możesz zmienić na +Infinity, by były na końcu)
  const av = typeof a === "number" ? a : (aIsDir ? -1 : -1);
  const bv = typeof b === "number" ? b : (bIsDir ? -1 : -1);
  return av - bv;
};

const compareModified = (a?: string, b?: string) => {
  const toTs = (s?: string) => {
    if (!s) return 0;
    const d = new Date(s);
    const t = d.getTime();
    return Number.isFinite(t) ? t : 0;
  };
  return toTs(a) - toTs(b);
};

// Stabilny sort (decorate-sort-undecorate)
const sortedEntries = React.useMemo(() => {
  const factor = sortDir === "asc" ? 1 : -1;
  const decorated = entries.map((e, i) => ({ e, i }));
  decorated.sort((A, B) => {
    const a = A.e;
    const b = B.e;
    let cmp = 0;
    switch (sortKey) {
      case "name":
        cmp = compareName(a.name, b.name);
        break;
      case "type":
        cmp = compareType(!!a.is_dir, !!b.is_dir, a.ext || "", b.ext || "");
        break;
      case "size":
        cmp = compareSize(a.size, b.size, a.is_dir, b.is_dir);
        break;
      case "modified":
        cmp = compareModified(a.modified, b.modified);
        break;
    }
    if (cmp === 0) return A.i - B.i; // stabilność
    return cmp * factor;
  });
  return decorated.map(d => d.e);
}, [entries, sortKey, sortDir, collator]);


  function headerBtnBaseStyle(extra: Partial<React.CSSProperties> = {}): React.CSSProperties {
    return {
      width: "100%",
      background: "transparent",
      border: "none",
      cursor: "pointer",
      fontSize: 16,
      padding: "6px 8px",
      borderRadius: 6,
      display: "flex",
      alignItems: "center",
      gap: 8,
      boxSizing: "border-box",
      ...extra,
    };
  }

  function attachStickyHoverHandlers(btn: HTMLButtonElement | null, active: boolean) {
    if (!btn) return;
    // ustaw kolor startowy w zależności od aktywności
    btn.style.background = active ? "#E4E4E4" : "transparent";

    // prosty „sticky hover”: na aktywnej kolumnie tło zostaje
    btn.onmouseenter = () => {
      btn.style.background = "#E4E4E4";
    };
    btn.onmouseleave = () => {
      if (!active) btn.style.background = "transparent";
    };
  }



  return (
    <div
      className="columns"
      style={{
        maxWidth: "50%",
        width: "100%",
        borderRight: "1px solid #cecece",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          maxHeight: "calc(100% - 68px)",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '24px', borderBottom: '1px solid #cecece' }}>
            {/* <button onClick={pickFolder} style={{width: '25%'}}>Wybierz folder…</button> */}
            {/* <DriveDropdown onSelectDrive={(path) => enterDir(1, path)} /> */}
            <PathBreadcrumb
              path={currentPath}
              onNavigate={(p) => enterDir(colNum, p)}
            />
        </div>
        <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'row', borderBottom: '1px solid #cecece', gap: 32, alignItems: 'center' }}>
          <div>
            <NewButton />
          </div>
          <div style={{ display: 'flex', flexDirection: 'row', gap: '8px'}}>
            {/* <ActionButton icon="../assets/outlined-icons/icons8-cut-24.png" alt="Cut" disabled={selectedEntries.length === 0} />
            <ActionButton icon="../assets/outlined-icons/icons8-copy-24.png" alt="Copy" disabled={selectedEntries.length === 0} />
            <ActionButton icon="../assets/outlined-icons/icons8-paste-24.png" alt="Paste"/>
            <ActionButton icon="../assets/outlined-icons/icons8-rename-24.png" alt="Rename" disabled={selectedEntries.length === 0} />
            <ActionButton 
              icon="../assets/outlined-icons/icons8-delete-24.png" 
              alt="Delete" 
              disabled={selectedEntries.length === 0}
              /> */}
            <ActionButtons 
              selectedPaths={selectedPaths}
              selectedEntries={selectedEntries}
              refreshColumn={async () => {
                const list = await invoke<DirEntryInfo[]>("list_dir", { path: state.currentPath });
                enterDir(colNum, state.currentPath);
              }}
            />
          </div>
          <div style={{marginLeft: 'auto'}}>
            <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0, alignItems: 'center', gap: 4}}><img src="../assets/outlined-icons/icons8-sort-24.png" alt="Refresh" style={{height: 20}}/><span style={{fontSize: 16}}>Sort</span></button>
          </div>
        </div>
        {/* <div style={{ padding: '16px 24px', display: 'flex', flexDirection: 'row', borderBottom: '1px solid #cecece' }}>
            <span style={{ display: 'flex' }}>Name</span>
            <div style={{
                width: "50%",
                display: "grid",
                gridTemplateColumns: "1fr 1.5fr 2fr",
                gap: 16,
                textAlign: "left",
                alignItems: "center",
                marginLeft: 'auto'
            }}>
                <span style={{ width: '1fr', fontSize: '16px' }}>Type</span>
                <span style={{ width: '1.5fr', fontSize: '16px' }}>Size</span>
                <span style={{ width: '2fr', fontSize: '16px', textAlign: 'right' }}>Modified</span>
            </div>
        </div> */}
      
<div
  style={{
    padding: "16px 20px",
    display: "flex",
    flexDirection: "row",
    borderBottom: "1px solid #cecece",
    alignItems: "center",
    gap: 0,
    boxSizing: "border-box",
  }}
>
  {/* Name (lewa połowa) */}
  <button
    onClick={() => handleChangeSort("name")}
    aria-label="Sort by Name"
    aria-sort={sortKey === "name" ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
    title="Sort by Name"
    style={{
      width: "50%",
      background: "transparent",
      border: "none",
      cursor: "pointer",
      fontSize: 16,
      fontWeight: sortKey === "name" ? 600 : 500,     // ← lekko pogrub aktywną
      padding: "6px 8px",
      borderRadius: 6,
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      boxSizing: "border-box",
    }}
    onMouseEnter={(e) => (e.currentTarget.style.background = "#E4E4E4")}
    onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
  >
    <span>Name</span>
    <SortIcon active={sortKey === "name"} dir={sortDir} />
  </button>

  {/* Right grid (Type / Size / Modified) */}
  <div
    style={{
      width: "50%",
      display: "grid",
      gridTemplateColumns: "1fr 1.5fr 2fr",
      marginLeft: "auto",
      alignItems: "center",
      overflow: "hidden",
      boxSizing: "border-box",
      gap: 0,
    }}
  >
    {/* Type */}
    <button
      onClick={() => handleChangeSort("type")}
      aria-label="Sort by Type"
      aria-sort={sortKey === "type" ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
      title="Sort by Type"
      style={{
        width: "100%",
        background: "transparent",
        border: "none",
        cursor: "pointer",
        fontSize: 16,
        fontWeight: sortKey === "type" ? 600 : 500,    // ← pogrub aktywną
        padding: "6px 8px",
        borderRadius: 6,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        boxSizing: "border-box",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#E4E4E4")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <span>Type</span>
      <SortIcon active={sortKey === "type"} dir={sortDir} />
    </button>

    {/* Size */}
    <button
      onClick={() => handleChangeSort("size")}
      aria-label="Sort by Size"
      aria-sort={sortKey === "size" ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
      title="Sort by Size"
      style={{
        width: "100%",
        background: "transparent",
        border: "none",
        cursor: "pointer",
        fontSize: 16,
        fontWeight: sortKey === "size" ? 600 : 500,    // ← pogrub aktywną
        padding: "6px 8px",
        borderRadius: 6,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 8,
        boxSizing: "border-box",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#E4E4E4")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <span>Size</span>
      <SortIcon active={sortKey === "size"} dir={sortDir} />
    </button>

    {/* Modified — WYRÓWNANIE DO PRAWEJ */}
    <button
      onClick={() => handleChangeSort("modified")}
      aria-label="Sort by Modified"
      aria-sort={sortKey === "modified" ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
      title="Sort by Modified"
      style={{
        width: "100%",
        background: "transparent",
        border: "none",
        cursor: "pointer",
        fontSize: 16,
        fontWeight: sortKey === "modified" ? 600 : 500, // ← pogrub aktywną
        padding: "6px 8px",
        borderRadius: 6,
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",     // ← prawy align w komórce gridu
        gap: 8,
        boxSizing: "border-box",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "#E4E4E4")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
    >
      <span>Modified</span>
      <SortIcon active={sortKey === "modified"} dir={sortDir} />
    </button>
  </div>
</div>
        <ul
          style={{
            padding: 20,
            margin: 0,
            listStyle: "none",
            overflowY: "auto",
            userSelect: "none",
          }}
        >
        <div
            onDoubleClick={() => goUp(colNum)}
            style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "4px",
                borderRadius: 6,
                cursor: !currentPath || currentPath === "/" ? "not-allowed" : "pointer",
                opacity: !currentPath || currentPath === "/" ? 0.4 : 1,
                userSelect: "none"
            }}
            onMouseEnter={(e) => {
                if (currentPath && currentPath !== "/")
                    e.currentTarget.style.background = "#E4E4E4";
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
            }}
        >
            <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0}}><img src="../assets/outlined-icons/icons8-arrow-up-24.png" alt="Refresh" style={{height: 20}}/></button>
            <span>..</span>
        </div>

        {sortedEntries.map(e => (
            <li
                    key={e.path}
                    onClick={ev => toggleSelect(colNum, ev, e)}
                    onDoubleClick={() => e.is_dir && enterDir(colNum, e.path)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      padding: "4px",
                      cursor: e.is_dir ? "pointer" : "default",
                      borderRadius: 4,
                      background: selectedPaths.has(e.path) ? "#cce5ff" : "transparent",
                    }}
                    onMouseEnter={(ev) => {
                      if (!selectedPaths.has(e.path)) {
                        (ev.currentTarget as HTMLElement).style.background = "#E4E4E4";
                      }
                    }}
                    onMouseLeave={(ev) => {
                      if (!selectedPaths.has(e.path)) {
                        (ev.currentTarget as HTMLElement).style.background = "transparent";
                      }
                    }}
                  >
                    <div style={{ display: "flex", gap: 8, flex: 1, minWidth: 0, width: '100%' }}>
                      <span style={{ flexShrink: 0 }}>{e.is_dir ? <button style={{outline: 'none', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', display: 'flex', padding: 0}}><img src="../assets/colored-icons/icons8-folder-48.png" alt="Refresh" style={{height: 20}}/></button> : <img src={getFileIcon(e.ext)} alt={e.ext || "File"} style={{height: 20}}/>}</span>
                      <span
                        title={e.name}
                        style={{
                          maxWidth: '80%',
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          minWidth: 0,
                          flex: 1,
                          fontSize: 16
                        }}
                      >
                        {e.name}
                      </span>
                    </div>
                    <div style={{
                      width: "100%",
                      display: "grid",
                      gridTemplateColumns: "1fr 1.5fr 2fr",
                      gap: 0,
                      textAlign: "left",
                      alignItems: "center"
                    }}>
                      <span style={{ width: '100%', fontSize: '16px', color: "#343434" }}>{e.ext ? `.${e.ext}` : ""}</span>
                      <span style={{ width: '100%', fontSize: '16px', color: "#343434" }}>{!e.is_dir ? formatSize(e.size) : ""}</span>
                      <span style={{ width: '100%', fontSize: '16px', textAlign: 'right', color: "#343434" }}>{e.modified ?? "-"}</span>
                    </div>
                  </li>
          ))}
        </ul>
      </div>

      <div
        style={{
          padding: 24,
          background: "#f5f5f5",
          borderTop: "1px solid #cecece",
        }}
      >
        {`${selectedFolders}/${totalFolders} folders, ${selectedFiles}/${totalFiles} files, ${formatSize(selectedSize)} selected`}
      </div>
    </div>
  );
};

