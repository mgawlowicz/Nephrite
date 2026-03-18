import React, { useState } from "react";
import styles from "./addRemoteModal.module.css";
import { useAppStore } from "../../store/useAppStore";
import { testFtpConnection } from "../../ipc/commands";

// Używamy dostępnych ikon jako placeholderów dla typów połączeń
import TerminalIcon from "/assets/outlined-icons/new-icons/collections-icons/terminal-fill.svg?react";
import GlobeIcon from "/assets/outlined-icons/new-icons/collections-icons/database-fill.svg?react"; // placeholder
import CloudIcon from "/assets/outlined-icons/new-icons/collections-icons/brain-fill.svg?react"; // placeholder
import HardDriveIcon from "/assets/outlined-icons/new-icons/collections-icons/hard-drive-fill.svg?react";
import FolderLockIcon from "/assets/outlined-icons/new-icons/collections-icons/folder-lock-fill.svg?react";
import CloseIcon from "/assets/outlined-icons/close.svg?react";

interface AddRemoteModalProps {
    open: boolean;
    onClose: () => void;
}

const REMOTE_TYPES = [
    {
        id: "sftp",
        name: "SFTP / SSH",
        desc: "Secure File Transfer Protocol",
        Icon: TerminalIcon,
        color: "#A3D957"
    },
    {
        id: "s3",
        name: "Amazon S3",
        desc: "AWS, DigitalOcean, MinIO",
        Icon: CloudIcon,
        color: "#FF9900"
    },
    {
        id: "smb",
        name: "SMB / CIFS",
        desc: "Windows Shares, NAS",
        Icon: HardDriveIcon,
        color: "#3B82F6"
    },
    {
        id: "ftp",
        name: "FTP / FTPS",
        desc: "File Transfer Protocol",
        Icon: GlobeIcon,
        color: "#EC4899"
    },
    {
        id: "webdav",
        name: "WebDAV",
        desc: "Nextcloud, ownCloud",
        Icon: FolderLockIcon,
        color: "#06B6D4"
    },
    {
        id: "gdrive",
        name: "Google Drive",
        desc: "Personal & Shared drives",
        Icon: CloudIcon,
        color: "#10B981"
    }
];

export const AddRemoteModal: React.FC<AddRemoteModalProps> = ({ open, onClose }) => {
    const [selectedProtocol, setSelectedProtocol] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        label: "",
        host: "",
        port: 21,
        username: "",
        password: ""
    });

    const addConnection = useAppStore(state => state.addConnection);

    const [testStatus, setTestStatus] = useState<"idle" | "testing" | "success" | "error">("idle");
    const [testMessage, setTestMessage] = useState("");

    const resetAndClose = () => {
        setSelectedProtocol(null);
        setFormData({ label: "", host: "", port: 21, username: "", password: "" });
        onClose();
    };

    if (!open) return null;

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.label || !formData.host) return;

        const profile = {
            id: `conn_${Date.now()}`,
            label: formData.label,
            protocol: selectedProtocol || "ftp",
            host: formData.host,
            port: Number(formData.port),
            username: formData.username || undefined,
            password: formData.password || undefined,
            timestamp: Date.now()
        };

        // Clear password from React state immediately — don't let it linger
        setFormData(prev => ({ ...prev, password: "" }));

        await addConnection(profile);
        resetAndClose();
    };

    const isPortValid = formData.port >= 1 && formData.port <= 65535;
    const canSubmit = formData.label.trim().length > 0 && formData.host.trim().length > 0 && isPortValid;

    const renderGrid = () => (
        <div className={styles.section}>
            <p className={styles.sectionLabel}>Select Connection Type</p>
            <div className={styles.grid}>
                {REMOTE_TYPES.map(({ id, name, desc, Icon, color }) => (
                    <div
                        key={id}
                        className={styles.typeCard}
                        onClick={() => id === "ftp" ? setSelectedProtocol(id) : null}
                        style={{ opacity: id === "ftp" ? 1 : 0.5, cursor: id === "ftp" ? "pointer" : "not-allowed" }}
                    >
                        <div className={styles.iconWrapper} style={{ color }}>
                            <Icon style={{ fill: color }} />
                        </div>
                        <div className={styles.info}>
                            <span className={styles.typeName}>{name}</span>
                            <span className={styles.typeDesc}>{desc}</span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );

    const renderForm = () => (
        <form className={styles.formContainer} onSubmit={handleSave}>
            <div className={styles.formHeader}>
                <p className={styles.sectionLabel}>Configure FTP Connection</p>
            </div>

            <div className={styles.inputGroup}>
                <label>Connection Name</label>
                <input
                    type="text"
                    placeholder="e.g. My Seedbox"
                    value={formData.label}
                    onChange={e => { setFormData({ ...formData, label: e.target.value }); }}
                    required
                />
            </div>

            <div className={styles.row}>
                <div className={styles.inputGroup} style={{ flex: 3 }}>
                    <label>Host / IP</label>
                    <input
                        type="text"
                        placeholder="192.168.1.100 or ftp.example.com"
                        value={formData.host}
                        onChange={e => { setFormData({ ...formData, host: e.target.value }); }}
                        required
                    />
                </div>
                <div className={styles.inputGroup} style={{ flex: 1 }}>
                    <label>Port</label>
                    <input
                        type="number"
                        min={1}
                        max={65535}
                        value={formData.port}
                        onChange={e => { setFormData({ ...formData, port: Number(e.target.value) }); }}
                        required
                    />
                </div>
            </div>

            <div className={styles.row}>
                <div className={styles.inputGroup}>
                    <label>Username (optional)</label>
                    <input
                        type="text"
                        placeholder="anonymous"
                        value={formData.username}
                        onChange={e => { setFormData({ ...formData, username: e.target.value }); }}
                    />
                </div>
                <div className={styles.inputGroup}>
                    <label>Password (optional)</label>
                    <input
                        type="password"
                        placeholder="••••••••"
                        value={formData.password}
                        onChange={e => { setFormData({ ...formData, password: e.target.value }); }}
                    />
                </div>
            </div>

            <div className={styles.row} style={{ gap: '8px', alignItems: 'center' }}>
                <button
                    type="button"
                    className={styles.testButton}
                    disabled={!formData.host || !isPortValid || testStatus === "testing"}
                    onClick={async () => {
                        setTestStatus("testing");
                        setTestMessage("");
                        try {
                            const msg = await testFtpConnection(
                                formData.host,
                                formData.port,
                                formData.username || undefined,
                                formData.password || undefined
                            );
                            setTestStatus("success");
                            setTestMessage(msg);
                        } catch (err: unknown) {
                            setTestStatus("error");
                            setTestMessage(String(err));
                        }
                    }}
                >
                    {testStatus === "testing" ? "Testing..." : "Test Connection"}
                </button>
                <button type="submit" className={styles.saveButton} disabled={!canSubmit}>Connect & Save</button>
            </div>
            {testMessage && (
                <div className={styles.testResult} style={{ color: testStatus === "success" ? "#10B981" : "#EF4444" }}>
                    {testMessage}
                </div>
            )}
        </form>
    );

    return (
        <div className={styles.overlay} onClick={resetAndClose}>
            <div className={styles.modal} onClick={(e) => { e.stopPropagation(); }}>
                <div className={styles.header}>
                    {selectedProtocol && (
                        <button
                            type="button"
                            className={styles.backHeaderButton}
                            onClick={() => { setSelectedProtocol(null); }}
                            title="Go back"
                        >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 12H5M12 19l-7-7 7-7" />
                            </svg>
                        </button>
                    )}
                    <p className={styles.title}>Add Remote Connection</p>
                    <div className={styles.closeButton} onClick={resetAndClose}>
                        <CloseIcon />
                    </div>
                </div>

                <div className={styles.content}>
                    {selectedProtocol ? renderForm() : renderGrid()}
                </div>

                <div className={styles.footer}>
                    <span className={styles.tip}>
                        Tip: Looking for others? <span>Suggest a protocol</span>
                    </span>
                </div>
            </div>
        </div>
    );
};
