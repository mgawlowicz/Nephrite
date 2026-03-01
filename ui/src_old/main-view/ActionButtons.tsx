
import React, { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { ActionButton } from "./ActionButton";
import { Toast } from "../Toast";
import "./css/ActionButtons.css";

type Props = {
  selectedPaths: Set<string>;
  selectedEntries: Array<{ path: string; type: "file" | "folder" }>;
  refreshColumn: () => void;
};

type DeleteResult = {
  ok: Array<{ path: string }>;
  err: Array<{ path: string; error: string }>;
};

type RenameResult = {
  oldPath: string;
  newPath: string;
};

export const ActionButtons: React.FC<Props> = ({
  selectedPaths,
  selectedEntries,
  refreshColumn,
}) => {
  const [modalDeleteOpen, setDeleteModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Toast (Twój interfejs)
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");

  // ===== Rename state =====
  const [modalRenameOpen, setRenameModalOpen] = useState(false);
  const [renameInput, setRenameInput] = useState("");
  const [renameError, setRenameError] = useState<string | null>(null);

  const selectedList = useMemo(() => Array.from(selectedPaths), [selectedPaths]);
  const selectedCount = selectedList.length;

  // Deduplikacja + sort dla delete (najgłębsze najpierw)
  const pathsToDelete = useMemo(() => {
    const unique = Array.from(new Set(selectedList));
    unique.sort((a, b) => depth(b) - depth(a));
    return unique;
  }, [selectedList]);

  const toggleDeleteModal = () => setDeleteModalOpen((prev) => !prev);

  // ===== Keyboard shortcuts =====
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      // Delete / Ctrl|Meta + Backspace → usuwanie
      const isDelete =
        key === "delete" ||
        (key === "backspace" && (e.ctrlKey || e.metaKey));
      if (isDelete && selectedCount > 0 && !busy) {
        e.preventDefault();
        setDeleteModalOpen(true);
        return;
      }

      // F2 → rename (tylko gdy dokładnie 1 element)
      if (key === "f2" && selectedCount === 1 && !busy) {
        e.preventDefault();
        openRenameModal();
        return;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedCount, busy]);

  // ===== Rename helpers =====
  const selectedPath = selectedCount === 1 ? selectedList[0] : null;
  const selectedBaseName = selectedPath ? basenameFromPath(selectedPath) : "";

  function openRenameModal() {
    if (!selectedPath) return;
    setRenameInput(selectedBaseName);
    setRenameError(null);
    setRenameModalOpen(true);
  }
  function closeRenameModal() {
    setRenameModalOpen(false);
  }

  function validateName(name: string): string | null {
    const trimmed = name.trim();
    if (!trimmed) return "Name cannot be empty.";
    if (trimmed === "." || trimmed === "..") return "Invalid name.";
    // POSIX: disallow '/'
    if (trimmed.includes("/")) return "Name cannot contain '/'.";
    // Windows invalids: <>:"/\|?*
    if (/[<>:"/\\|?*]/.test(trimmed)) return "Name contains invalid characters.";
    // Windows: cannot end with dot or space
    if (/[. ]$/.test(trimmed)) return "Name cannot end with a dot or space.";
    // Windows reserved names
    const reserved = new Set([
      "CON","PRN","AUX","NUL",
      "COM1","COM2","COM3","COM4","COM5","COM6","COM7","COM8","COM9",
      "LPT1","LPT2","LPT3","LPT4","LPT5","LPT6","LPT7","LPT8","LPT9",
    ]);
    if (reserved.has(trimmed.toUpperCase())) return "Name is reserved.";
    // Length (common limit ~255, depends on FS)
    if (trimmed.length > 255) return "Name too long.";
    return null;
  }

  async function handleRenameSubmit() {
    if (!selectedPath) return;
    const err = validateName(renameInput);
    if (err) {
      setRenameError(err);
      return;
    }
    try {
      setBusy(true);
      const res = (await invoke("rename_entry", {
        oldPath: selectedPath,
        newName: renameInput.trim(),
      })) as RenameResult;

      setToastType("success");
      setToastMsg(`Renamed to: ${basenameFromPath(res.newPath)}`);
      setRenameModalOpen(false);
      refreshColumn();
    } catch (e: any) {
      console.error("Rename error:", e);
      setToastType("error");
      // Spróbuj wyciągnąć sensowny komunikat z e
      const msg = typeof e === "string" ? e : e?.message || "Rename failed.";
      setToastMsg(msg);
    } finally {
      setBusy(false);
    }
  }

  // ===== Delete handlers (jak wcześniej, z angielskimi tekstami) =====
  const handleDelete = async () => {
    if (pathsToDelete.length === 0) {
      setDeleteModalOpen(false);
      return;
    }
    try {
      setBusy(true);
      const result = (await invoke("delete_files", {
        paths: pathsToDelete,
      })) as DeleteResult;

      const okCount = result?.ok?.length ?? 0;
      const errCount = result?.err?.length ?? 0;

      if (errCount === 0) {
        setToastType("success");
        setToastMsg(`Deleted ${okCount} item(s).`);
      } else if (okCount > 0) {
        setToastType("error");
        setToastMsg(
          `Deleted ${okCount} item(s), ${errCount} failed. Check permissions or locks.`
        );
        console.warn("Delete errors:", result.err);
      } else {
        setToastType("error");
        setToastMsg("Failed to delete any selected item.");
      }

      setDeleteModalOpen(false);
      refreshColumn();
    } catch (e) {
      console.error("Delete error:", e);
      setToastType("error");
      setToastMsg("An error occurred while deleting.");
    } finally {
      setBusy(false);
    }
  };

  // ===== Disable rules =====
  const deleteDisabled = selectedCount === 0 || busy;
  const renameDisabled = selectedCount !== 1 || busy || isProtectedRootOrShareRootName(selectedBaseName) || isProtectedFullPath(selectedPath);

  const onToastClose = () => setToastMsg(null);

  return (
    <>
      <div className="actionbar">
        <ActionButton
          icon="../assets/outlined-icons/icons8-rename-24.png"
          alt="Rename"
          disabled={renameDisabled}
          onClick={openRenameModal}
        />
        <ActionButton
          icon="../assets/outlined-icons/icons8-delete-24.png"
          alt="Delete"
          disabled={deleteDisabled}
          onClick={toggleDeleteModal}
        />
      </div>

      {/* ===== Rename modal ===== */}
      {modalRenameOpen && (
        <div className="modal-backdrop" onClick={closeRenameModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="rename-modal-title">Rename item</h2>
            </div>

            <div className="modal-body">
              <label className="form-label" htmlFor="rename-input">
                New name
              </label>
              <input
                id="rename-input"
                className={`input ${renameError ? "input-error" : ""}`}
                type="text"
                autoFocus
                value={renameInput}
                onChange={(e) => {
                  setRenameInput(e.target.value);
                  if (renameError) setRenameError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleRenameSubmit();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    closeRenameModal();
                  }
                }}
                placeholder="Enter new name"
              />
              {renameError && <p className="error-text">{renameError}</p>}
              <p className="modal-hint">
                The name cannot contain invalid characters and must be within
                file-system limits.
              </p>
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-primary"
                onClick={handleRenameSubmit}
                disabled={busy}
              >
                {busy ? "Renaming…" : "Save"}
              </button>
              <button className="btn btn-secondary" onClick={closeRenameModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Delete modal (angielski) ===== */}
      {modalDeleteOpen && (
        <div className="modal-backdrop" onClick={toggleDeleteModal}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 id="delete-modal-title">Confirm deletion</h2>
            </div>

            <div className="modal-body">
              <p>
                Are you sure you want to <strong>permanently delete</strong> the
                selected items?
              </p>
              <p className="modal-count">
                Selected: <strong>{selectedCount}</strong>
              </p>
              <p className="modal-hint">
                This action cannot be undone. Make sure the selection is
                correct.
              </p>
            </div>

            <div className="modal-actions">
              <button
                className="btn btn-danger"
                onClick={handleDelete}
                disabled={busy}
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
              <button className="btn btn-secondary" onClick={toggleDeleteModal}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <Toast message={toastMsg} type={toastType} onClose={onToastClose} />
      )}
    </>
  );
};

/* ========== helpers ========== */
function depth(p: string): number {
  const norm = p.replace(/\\\\/g, "\\");
  const countSlash = (norm.match(/\//g) || []).length;
  const countBack = (norm.match(/\\/g) || []).length;
  return Math.max(countSlash, countBack);
}

function basenameFromPath(p: string): string {
  const norm = p.replace(/\\+/g, "\\").replace(/\/+/g, "/");
  // Strip trailing slash/backslash
  const stripped = norm.replace(/[\\\/]+$/, "");
  const parts = stripped.includes("\\")
    ? stripped.split("\\")
    : stripped.split("/");
  return parts[parts.length - 1] || "";
}

function isProtectedRootOrShareRootName(name: string): boolean {
  // Avoid trying to rename "." or ".."
  if (name === "." || name === "..") return true;
  return false;
}
function isProtectedFullPath(p: string | null): boolean {
  if (!p) return false;
  const s = p.replace(/\//g, "\\");
  // Windows drive root "C:\" or "D:\" (allow both 'C:' and 'C:\' forms)
  if (/^[A-Za-z]:\\?$/.test(s)) return true;
  // UNC share root "\\server\share"
  if (/^\\\\[^\\]+\\[^\\]+\\?$/.test(s)) return true;
  // POSIX root "/"
  if (p === "/") return true;
  return false;
}
