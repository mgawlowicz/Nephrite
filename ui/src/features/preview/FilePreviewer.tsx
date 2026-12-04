import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { convertFileSrc } from '@tauri-apps/api/core';
import DOMPurify from 'dompurify';
import styles from './FilePreviewer.module.css';
import { DirectoryEntry } from '../../ipc/types';

// PrismJS for Syntax Highlighting
import Prism from './prism-setup';
import 'prismjs/themes/prism-tomorrow.css';

// Icons
import PlusIcon from "/assets/outlined-icons/new-icons/plus.svg?react";
import MinusIcon from "/assets/outlined-icons/new-icons/minus.svg?react";
import RotateIcon from "/assets/outlined-icons/new-icons/arrows-clockwise.svg?react"; // We'll use this for rotate
import ResetIcon from "/assets/outlined-icons/new-icons/arrow-clockwise.svg?react"; // And this for reset as requested
import CopyIcon from "/assets/outlined-icons/copy.svg?react";

interface FilePreviewerProps {
  entry: DirectoryEntry | null;
}

// Basic type detection
const getPreviewType = (entry: DirectoryEntry): 'image' | 'video' | 'text' | 'folder' | 'unsupported' => {
  if (entry.is_dir) return 'folder';

  const ext = entry.name.split('.').pop()?.toLowerCase() || '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'ico', 'bmp', 'avif'].includes(ext)) return 'image';
  if (['mp4', 'webm', 'ogg', 'mov', 'mkv', 'avi'].includes(ext)) return 'video';
  if ([
    'txt', 'md', 'json', 'ts', 'tsx', 'js', 'jsx', 'css', 'html', 'rs', 'toml', 'yaml', 'yml', 
    'ini', 'cfg', 'log', 'csv', 'sql', 'sh', 'py', 'lua', 'env', 'bat', 'ps1', 
    'c', 'h', 'cpp', 'cs', 'java', 'php', 'swift'
  ].includes(ext)) return 'text';
  return 'unsupported';
};

const getPrismLanguage = (ext: string): string => {
  const mapping: Record<string, string> = {
    'rs': 'rust',
    'ts': 'typescript',
    'tsx': 'typescript',
    'js': 'javascript',
    'jsx': 'javascript',
    'json': 'json',
    'css': 'css',
    'html': 'markup',
    'md': 'markdown',
    'toml': 'toml',
    'yaml': 'yaml',
    'yml': 'yaml',
    'sql': 'sql',
    'py': 'python',
    'sh': 'bash',
    'c': 'c',
    'h': 'cpp',
    'cpp': 'cpp',
    'cs': 'csharp',
    'java': 'java',
    'php': 'php',
    'swift': 'swift',
    'ps1': 'powershell',
    'bat': 'batch',
    'lua': 'lua',
    'ini': 'ini',
    'cfg': 'ini',
    'env': 'ini',
  };
  return mapping[ext] || 'clike';
};

export const FilePreviewer: React.FC<FilePreviewerProps> = ({ entry }) => {
  const [textContent, setTextContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => {
    const initialType = entry ? getPreviewType(entry) : 'unsupported';
    return initialType === 'text' || initialType === 'image';
  });
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Image manipulation state
  const [viewState, setViewState] = useState({ zoom: 1, offset: { x: 0, y: 0 } });
  const [rotation, setRotation] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);
  const [resolvedImagePath, setResolvedImagePath] = useState<string | null>(null);

  // Interaction state
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const previewType = useMemo(() => entry ? getPreviewType(entry) : 'unsupported', [entry]);

  const [prevPath, setPrevPath] = useState<string | undefined>(entry?.path);

  // Reset state on entry change - during render to avoid cascading effect renders
  if (entry?.path !== prevPath) {
    setPrevPath(entry?.path);
    setViewState({ zoom: 1, offset: { x: 0, y: 0 } });
    setRotation(0);
    setIsFlipped(false);
    setDimensions(null);
    setTextContent(null);
    setResolvedImagePath(null);
    setError(null);
    // Move loading reset to head of change to avoid cascading renders in effect
    const nextType = entry ? getPreviewType(entry) : 'unsupported';
    setLoading(nextType === 'text' || nextType === 'image');
  }

  const getConstrainedOffset = useCallback((x: number, y: number, currentZoom: number) => {
    if (!containerRef.current) return { x, y };
    
    const rect = containerRef.current.getBoundingClientRect();
    
    // Fallback if dimensions aren't loaded yet
    const dw = Math.max(dimensions?.width ?? rect.width ?? 1, 1);
    const dh = Math.max(dimensions?.height ?? rect.height ?? 1, 1);

    const padding = 64;
    const availW = Math.max(0, rect.width - padding);
    const availH = Math.max(0, rect.height - padding);
    
    const ratio = Math.min(availW / dw, availH / dh, 1);
    const baseW = dw * ratio;
    const baseH = dh * ratio;
    
    const scaledW = baseW * currentZoom;
    const scaledH = baseH * currentZoom;
    
    // High permissiveness: allow dragging until only 10% stays visible
    const margin = 0.9; 
    const limitX = (scaledW / 2) + (rect.width / 2) * margin;
    const limitY = (scaledH / 2) + (rect.height / 2) * margin;

    return {
      x: Math.max(-limitX, Math.min(limitX, x)),
      y: Math.max(-limitY, Math.min(limitY, y))
    };
  }, [dimensions]);

  // Handle native wheel for reliable preventDefault and focal zoom
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleNativeWheel = (e: WheelEvent) => {
      if (previewType !== 'image') return;
      
      e.preventDefault();
      
      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - (rect.left + rect.width / 2);
      const mouseY = e.clientY - (rect.top + rect.height / 2);

      const normalizedDelta = -e.deltaY / 100;
      const zoomFactor = Math.pow(1.15, normalizedDelta);
      
      setViewState(prev => {
        const nextZoom = Math.max(0.1, Math.min(50, prev.zoom * zoomFactor));
        const actualFactor = nextZoom / prev.zoom;
        
        const newX = mouseX - (mouseX - prev.offset.x) * actualFactor;
        const newY = mouseY - (mouseY - prev.offset.y) * actualFactor;
        
        return {
          zoom: nextZoom,
          offset: getConstrainedOffset(newX, newY, nextZoom)
        };
      });
    };

    container.addEventListener('wheel', handleNativeWheel, { passive: false });
    return () => { container.removeEventListener('wheel', handleNativeWheel); };
  }, [previewType, getConstrainedOffset]); // Re-bind basics to stay consistent with helpers

  useEffect(() => {
    if (!entry || entry.is_dir) {
      return;
    }

    if (previewType === 'text' && entry.path) {
      let isMounted = true;

      invoke('fs_read_preview', { path: entry.path, maxSize: 50 * 1024 })
        .then((content) => {
          if (isMounted) setTextContent(content as string);
        })
        .catch((e: unknown) => {
          if (isMounted) setError(String(e));
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });

      return () => { isMounted = false; };
    } else if (previewType === 'image' && entry.path) {
      let isMounted = true;

      invoke('fs_get_image_preview', { path: entry.path })
        .then((path) => {
          if (isMounted) setResolvedImagePath(path as string);
        })
        .catch((e: unknown) => {
          if (isMounted) setError(String(e));
        })
        .finally(() => {
          if (isMounted) setLoading(false);
        });

      return () => { isMounted = false; };
    }
  }, [entry?.path, previewType]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    setDimensions({ width: nw, height: nh });

    // Smart initial scaling for small images (e.g. icons 24x24)
    // If image is very small, we upscale it initially so user can actually see it
    if (nw < 128 || nh < 128) {
      const scale = Math.min(4, Math.floor(256 / Math.max(nw, nh)));
      if (scale > 1) {
        setViewState(prev => ({ ...prev, zoom: scale }));
      }
    }
  };

  const handleZoom = (factor: number) => {
    setViewState(prev => {
        const nextZoom = Math.max(0.1, Math.min(50, prev.zoom * factor));
        return {
          ...prev,
          zoom: nextZoom,
          offset: getConstrainedOffset(prev.offset.x, prev.offset.y, nextZoom)
        };
    });
  };

  // handleWheel is now native in useEffect to avoid React issues with preventDefault/passive


  const handleMouseDown = (e: React.MouseEvent) => {
    if (previewType === 'image') {
      setIsDragging(true);
      setDragStart({ x: e.clientX - viewState.offset.x, y: e.clientY - viewState.offset.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && containerRef.current) {
      const newX = e.clientX - dragStart.x;
      const newY = e.clientY - dragStart.y;
      
      setViewState(prev => ({
        ...prev,
        offset: getConstrainedOffset(newX, newY, prev.zoom)
      }));
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const copyPath = async () => {
    if (entry?.path) {
      await navigator.clipboard.writeText(entry.path);
      // We could add a toast here if we had access to the store, but let's keep it simple for now
    }
  };

  if (!entry) {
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
        return (
          <div className={styles.imageContainer}>
            <div className={styles.toolbar}>
              <div className={styles.actionGroup}>
                <button className={styles.toolbarButton} onClick={() => { handleZoom(1.25); }} title="Zoom In">
                  <PlusIcon />
                </button>
                <button className={styles.toolbarButton} onClick={() => { handleZoom(0.8); }} title="Zoom Out">
                  <MinusIcon />
                </button>
                <button className={styles.toolbarButton} onClick={() => { setViewState({ zoom: 1, offset: { x: 0, y: 0 } }); setRotation(0); setIsFlipped(false); }} title="Reset View">
                  <ResetIcon />
                </button>
              </div>
              <div className={styles.divider} />
              <button className={styles.toolbarButton} onClick={() => { setRotation(r => (r + 90) % 360); }} title="Rotate Clockwise">
                <RotateIcon />
              </button>
              <div className={styles.divider} />
              <button className={styles.toolbarButton} onClick={copyPath} title="Copy Path">
                <CopyIcon className={styles.iconStroke} />
              </button>
            </div>
            <div 
              ref={containerRef}
              className={styles.contentArea} 
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              >
                {resolvedImagePath && (
                  <img
                    src={convertFileSrc(resolvedImagePath)}
                    alt="Preview"
                    className={`${styles.imagePreview} ${viewState.zoom > 1 ? styles.pixelated : ''} ${isDragging ? styles.noTransition : ''}`}
                    onLoad={handleImageLoad}
                    onError={() => { setError('Failed to load image preview'); }}
                    style={{
                      transform: `translate(${viewState.offset.x}px, ${viewState.offset.y}px) scale(${viewState.zoom}) rotate(${rotation}deg) scaleX(${isFlipped ? -1 : 1})`,
                    }}
                    draggable={false}
                  />
                )}
              </div>
            <div className={styles.footer}>
              <div className={styles.selectionInfo}>
                <span>{dimensions ? `${dimensions.width} × ${dimensions.height} px` : 'Loading...'}</span>
                <span>{entry.formatted_size}</span>
                <span>{entry.ext.toLowerCase() || 'file'}</span>
              </div>
              <div className={styles.freeSpace}>
                <span>Modified: {entry.formatted_date}</span>
              </div>
            </div>
          </div>
        );
      case 'video':
        return (
          <div className={styles.imageContainer}>
            <div className={styles.toolbar}>
               <div className={styles.actionGroup}>
                  <button className={styles.toolbarButton} onClick={copyPath} title="Copy Path">
                    <CopyIcon className={styles.iconStroke} />
                  </button>
               </div>
            </div>
            <div className={styles.contentArea}>
              <video 
                src={convertFileSrc(entry.path)} 
                controls 
                className={styles.videoPreview} 
                autoPlay 
                muted 
                loop 
                playsInline
              />
            </div>
            <div className={styles.footer}>
              <div className={styles.selectionInfo}>
                <span>Video</span>
                <span>{entry.formatted_size}</span>
              </div>
              <div className={styles.freeSpace}>
                <span className={styles.codecHint}>Modified: {entry.formatted_date} • Tip: If video won't play, you may need system HEVC extensions.</span>
              </div>
            </div>
          </div>
        );
      case 'text': {
        const language = getPrismLanguage(entry.ext.toLowerCase());
        let highlighted = '';
        if (textContent) {
          try {
            // Safer way to access Prism languages
            const prism = Prism as { 
              languages: Record<string, unknown>; 
              highlight: (text: string, grammar: unknown, language: string) => string 
            };
            const prismLang = prism.languages[language] ?? prism.languages.clike;
            if (!prismLang) {
              console.warn(`Prism grammar for ${language} and clike missing, using raw text.`);
              highlighted = textContent;
            } else {
              highlighted = prism.highlight(textContent, prismLang, language);
            }
          } catch (e: unknown) {
            console.error(`Prism highlighting failed for ${language}:`, e);
            highlighted = textContent; // Fallback to raw text
          }
        }
        const rawLines = textContent ? textContent.split(/\r?\n/) : [];

        return (
          <div className={styles.imageContainer}>
            <div className={styles.toolbar}>
              <div className={styles.actionGroup}>
                <button className={styles.toolbarButton} onClick={() => { void copyPath(); }} title="Copy Path">
                  <CopyIcon className={styles.iconStroke} />
                </button>
              </div>
              <div className={styles.divider} />
              <div className={styles.toolbarInfo}>UTF-8 • {language}</div>
            </div>
            <div className={`${styles.contentArea} ${styles.textContentArea}`}>
              <div className={styles.textInnerWrapper}>
                <div className={styles.textGutter}>
                  {rawLines.map((_, i) => (
                    <div key={i} className={styles.lineNumber}>{i + 1}</div>
                  ))}
                </div>
                <pre className={`${styles.textPreview} language-${language}`}>
                  <code dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(highlighted) }} />
                </pre>
              </div>
            </div>
            <div className={styles.footer}>
              <div className={styles.selectionInfo}>
                <span>{rawLines.length} lines</span>
                <span>{entry.formatted_size}</span>
                <span>{entry.ext.toLowerCase() || 'text'}</span>
              </div>
              <div className={styles.freeSpace}>
                <span>Modified: {entry.formatted_date}</span>
              </div>
            </div>
          </div>
        );
      }
      case 'folder':
        return (
          <div className={styles.imageContainer}>
            <div className={styles.toolbar}>
               <div className={styles.actionGroup}>
                  <button className={styles.toolbarButton} onClick={copyPath} title="Copy Path">
                    <CopyIcon className={styles.iconStroke} />
                  </button>
               </div>
            </div>
            <div className={`${styles.contentArea} ${styles.infoContentArea}`}>
               <div className={styles.infoCard}>
                  <span className={styles.infoIcon}>📁</span>
                  <h2 className={styles.infoTitle}>{entry.name}</h2>
                  <div className={styles.infoDetails}>
                    <div className={styles.infoRow}><span className={styles.label}>Type:</span> <span>Folder</span></div>
                    <div className={styles.infoRow}><span className={styles.label}>Path:</span> <span className={styles.pathValue}>{entry.path}</span></div>
                    <div className={styles.infoRow}><span className={styles.label}>Modified:</span> <span>{entry.formatted_date}</span></div>
                  </div>
               </div>
            </div>
            <div className={styles.footer}>
              <div className={styles.freeSpace}>
                <span>Folder View</span>
              </div>
            </div>
          </div>
        );
      default:
        return (
          <div className={styles.imageContainer}>
             <div className={styles.toolbar}>
               <div className={styles.actionGroup}>
                  <button className={styles.toolbarButton} onClick={copyPath} title="Copy Path">
                    <CopyIcon className={styles.iconStroke} />
                  </button>
               </div>
            </div>
            <div className={`${styles.contentArea} ${styles.infoContentArea}`}>
               <div className={styles.infoCard}>
                  <span className={styles.infoIcon}>📄</span>
                  <h2 className={styles.infoTitle}>{entry.name}</h2>
                  <div className={styles.infoDetails}>
                    <div className={styles.infoRow}><span className={styles.label}>Size:</span> <span>{entry.formatted_size}</span></div>
                    <div className={styles.infoRow}><span className={styles.label}>Extension:</span> <span>{entry.ext.toUpperCase()}</span></div>
                    <div className={styles.infoRow}><span className={styles.label}>Path:</span> <span className={styles.pathValue}>{entry.path}</span></div>
                    <div className={styles.infoRow}><span className={styles.label}>Modified:</span> <span>{entry.formatted_date}</span></div>
                  </div>
                  <div className={styles.unsupportedNote}>Rich preview is not available for this file type.</div>
               </div>
            </div>
             <div className={styles.footer}>
              <div className={styles.freeSpace}>
                <span>Unsupported File</span>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <div className={`${styles.container} ${styles[previewType] || ''}`}>
      {renderContent()}
    </div>
  );
};
