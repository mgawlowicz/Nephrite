import React, { useEffect, useState, useMemo } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { convertFileSrc } from '@tauri-apps/api/core';
import styles from './FilePreviewer.module.css';

interface FilePreviewerProps {
  filePath: string | null;
}

// Basic type detection
const getPreviewType = (path: string): 'image' | 'video' | 'text' | 'unsupported' => {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp'].includes(ext)) return 'image';
  if (['mp4', 'webm', 'ogg', 'mov'].includes(ext)) return 'video';
  if (['txt', 'md', 'json', 'ts', 'tsx', 'js', 'jsx', 'css', 'html', 'rs', 'toml', 'yaml', 'yml', 'ini', 'cfg', 'log', 'csv'].includes(ext)) return 'text';
  return 'unsupported'; // Fallback / HexViewer to be implemented
};

export const FilePreviewer: React.FC<FilePreviewerProps> = ({ filePath }) => {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const previewType = useMemo(() => filePath ? getPreviewType(filePath) : 'unsupported', [filePath]);

  useEffect(() => {
    if (!filePath) {
      setTextContent(null);
      setError(null);
      return;
    }

    if (previewType === 'text') {
      let isMounted = true;
      setLoading(true);
      setError(null);
      
      // We will invoke a newly created rust command: 'fs_read_preview'
      invoke('fs_read_preview', { path: filePath, maxSize: 50 * 1024 })
        .then((content) => {
            if(isMounted) setTextContent(content as string);
        })
        .catch((e) => {
            if(isMounted) setError(String(e));
        })
        .finally(() => {
            if(isMounted) setLoading(false);
        });

      return () => { isMounted = false; };
    } else {
        setTextContent(null);
        setError(null);
    }
  }, [filePath, previewType]);

  if (!filePath) {
    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <span>No file selected for preview</span>
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (loading) return <div>Loading preview...</div>;
    if (error) return <div className={styles.unsupported}>Error: {error}</div>;

    switch (previewType) {
      case 'image':
        return <img src={convertFileSrc(filePath)} alt="Preview" className={styles.imagePreview} />;
      case 'video':
        return <video src={convertFileSrc(filePath)} controls className={styles.imagePreview} autoPlay muted loop />;
      case 'text':
        return <pre className={styles.textPreview}>{textContent}</pre>;
      default:
        return (
          <div className={styles.unsupported}>
            <span style={{ fontSize: '3rem' }}>📄</span>
            <span>No rich preview available.</span>
          </div>
        );
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>{filePath.split('\\').pop() || filePath.split('/').pop()}</div>
      {renderContent()}
    </div>
  );
};
