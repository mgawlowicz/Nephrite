import React, { useState, useEffect } from "react";
import { ActionButton } from "./ActionButton";
import { invoke } from "@tauri-apps/api/core";
import { useToast } from "./useToast";
import { Toast } from "./Toast";

type Props = {
    selectedPaths: Set<string>;
    selectedEntries: any[];
    refreshColumn: () => void;
};


export const ActionButtons: React.FC<Props> = ({
    selectedPaths,
    selectedEntries,
    refreshColumn,
}) => {
    const [modalDeleteOpen, setDeleteModalOpen] = useState(false);
    const toast = useToast();

    const toggleDeleteModal = () => setDeleteModalOpen((prev) => !prev);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "x") {
                e.preventDefault();
                toggleDeleteModal();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    const handleDelete = async () => {
        try {
            await invoke("delete_files", { paths: Array.from(selectedPaths) });
            toggleDeleteModal();
        } catch (e) {
            console.error("Delete error:", e);
        }
    };

    return (
        <>
            <div style={{ display: 'flex', flexDirection: 'row', gap: '8px' }}>
                <ActionButton
                    icon="../assets/outlined-icons/icons8-delete-24.png"
                    alt="Delete"
                    //disabled={selectedEntries.length === 0}
                    onClick={toggleDeleteModal}
                />
            </div>
            {modalDeleteOpen && (
                <div
                    onClick={toggleDeleteModal}
                    style={{
                        position: "fixed",
                        top: 0,
                        left: 0,
                        width: "100vw",
                        height: "100vh",
                        backgroundColor: "rgba(0,0,0,0.3)",
                        display: "flex",
                        justifyContent: "center",
                        alignItems: "center",
                        zIndex: 1000,
                    }}
                >
                    <div
                        onClick={e => e.stopPropagation()}
                        style={{
                            backgroundColor: "#fff",
                            padding: "8px 4px",
                            borderRadius: 12,
                            width: "80%",
                            minHeight: 200,
                            maxWidth: 600,
                            display: "flex",
                            alignItems: "start",
                            gap: 8,
                        }}
                    >
                        <div style={{ display: 'flex', alignItems: 'center', padding: '0px 12px', gap: 12, width: "100%" }}>
                            <p>Czy na pewno chcesz usunąć wybrane elementy?</p>
                            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                                <button onClick={handleDelete}>Usuń</button>
                                <button onClick={toggleDeleteModal}>Anuluj</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};
