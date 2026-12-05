use crate::core::net::ftp_pool::FtpPool;
use crate::core::vfs::provider::VfsProvider;
use crate::error::{AppError, AppResult};
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};
use async_trait::async_trait;
use std::sync::Arc;

pub struct FtpProvider {
    pool: Arc<FtpPool>,
}

impl FtpProvider {
    pub fn new() -> Self {
        Self {
            pool: Arc::new(FtpPool::new()),
        }
    }

    /// Perform an operation with auto-reconnect on failure.
    async fn with_connection<F, Fut, T>(&self, conn_id: &str, op: F) -> AppResult<T>
    where
        F: Fn(suppaftp::tokio::AsyncFtpStream) -> Fut + Clone,
        Fut: std::future::Future<Output = AppResult<(T, suppaftp::tokio::AsyncFtpStream)>>,
    {
        // First attempt with pooled connection
        let stream = self
            .pool
            .acquire(conn_id)
            .await
            .map_err(AppError::Vfs)?;
        match (op.clone())(stream).await {
            Ok((result, stream)) => {
                self.pool.release(conn_id, stream).await;
                Ok(result)
            }
            Err(_first_err) => {
                // Connection might have died — force reconnect
                let stream = self
                    .pool
                    .acquire(conn_id)
                    .await
                    .map_err(AppError::Vfs)?;
                match op(stream).await {
                    Ok((result, stream)) => {
                        self.pool.release(conn_id, stream).await;
                        Ok(result)
                    }
                    Err(e) => Err(e),
                }
            }
        }
    }
}

#[async_trait]
impl VfsProvider for FtpProvider {
    fn scheme(&self) -> &'static str {
        "ftp"
    }

    async fn list_dir(
        &self,
        path: &str,
        sort_key: &str,
        sort_dir: &str,
        sort_grouped: bool,
    ) -> AppResult<tokio::sync::mpsc::Receiver<AppResult<Vec<DirectoryEntry>>>> {
        let (tx, rx) = tokio::sync::mpsc::channel(10);
        let path_owned = path.to_string();
        let sort_key_owned = sort_key.to_string();
        let sort_dir_owned = sort_dir.to_string();

        // Check cache first
        if let Some(cached) = self.pool.get_cached_listing(path).await {
            tokio::spawn(async move {
                let sorted = sort_entries(cached, &sort_key_owned, &sort_dir_owned, sort_grouped);
                for chunk in sorted.chunks(200) {
                    if tx.send(Ok(chunk.to_vec())).await.is_err() {
                        break;
                    }
                }
            });
            return Ok(rx);
        }

        let (conn_id, remote_path) = FtpPool::parse_path(path);
        let remote_path_clone = remote_path.clone();

        let list_output: Vec<String> = self
            .with_connection(&conn_id, move |mut stream| {
                let rp = remote_path_clone.clone();
                async move {
                    stream
                        .cwd(&rp)
                        .await
                        .map_err(|e| AppError::Vfs(format!("FTP CWD failed to {}: {}", rp, e)))?;

                    let output = stream
                        .list(None)
                        .await
                        .map_err(|e| AppError::Vfs(format!("FTP LIST failed: {}", e)))?;

                    Ok((output, stream))
                }
            })
            .await?;

        let mut entries = Vec::new();
        for line in list_output {
            if let Some(entry) = crate::core::utils::ftp_parser::parse_list_line(&line, &path_owned) {
                entries.push(entry);
            }
        }

        // Cache the unsorted entries
        self.pool
            .set_cached_listing(&path_owned, entries.clone())
            .await;

        let _pool_clone = self.pool.clone();
        tokio::spawn(async move {
            let sorted = sort_entries(entries, &sort_key_owned, &sort_dir_owned, sort_grouped);
            for chunk in sorted.chunks(200) {
                if tx.send(Ok(chunk.to_vec())).await.is_err() {
                    break;
                }
            }
        });

        Ok(rx)
    }

    async fn create_folder(&self, path: &str) -> AppResult<String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                stream
                    .mkdir(&rp)
                    .await
                    .map_err(|e| AppError::Vfs(format!("FTP MKDIR failed: {}", e)))?;
                Ok(((), stream))
            }
        })
        .await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(path.to_string())
    }

    async fn create_file(&self, path: &str) -> AppResult<String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                let mut cursor = std::io::Cursor::new(Vec::<u8>::new());
                stream
                    .put_file(&rp, &mut cursor)
                    .await
                    .map(|_| ())
                    .map_err(|e| AppError::Vfs(format!("FTP create file failed: {}", e)))?;
                Ok(((), stream))
            }
        })
        .await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(path.to_string())
    }

    async fn rename(&self, old_path: &str, new_name: &str) -> AppResult<()> {
        let (conn_id, old_remote_path) = FtpPool::parse_path(old_path);

        let new_remote_path = match old_remote_path.rfind('/') {
            Some(idx) => format!("{}/{}", &old_remote_path[..idx], new_name),
            None => format!("/{}", new_name),
        };

        if old_remote_path == new_remote_path {
            return Ok(());
        }

        self.with_connection(&conn_id, move |mut stream| {
            let old_rp = old_remote_path.clone();
            let new_rp = new_remote_path.clone();
            async move {
                stream
                    .rename(&old_rp, &new_rp)
                    .await
                    .map(|_| ())
                    .map_err(|e| AppError::Vfs(format!("FTP RENAME failed: {}", e)))?;
                Ok(((), stream))
            }
        })
        .await?;

        self.pool.invalidate_parent_cache(old_path).await;
        Ok(())
    }

    async fn delete(&self, path: &str) -> AppResult<()> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                if stream.rm(&rp).await.is_err() {
                    stream
                        .rmdir(&rp)
                        .await
                        .map_err(|e| AppError::Vfs(format!("FTP RM/RMDIR failed: {}", e)))?;
                }
                Ok(((), stream))
            }
        })
        .await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(())
    }

    async fn get_metadata(&self, path: &str) -> AppResult<ExtendedMetadata> {
        let (conn_id, _) = crate::core::net::ftp_pool::FtpPool::parse_path(path);
        
        // Check if connection exists in ConnectionManager
        use crate::core::net::connections::ConnectionManager;
        let conns = ConnectionManager::load_connections_public()
            .map_err(|e| AppError::Vfs(format!("Failed to load connections: {}", e)))?;
            
        if !conns.iter().any(|c| c.id == conn_id) {
            return Err(AppError::Vfs(format!("Connection {} no longer exists", conn_id)));
        }

        Ok(ExtendedMetadata {
            created: None,
            accessed: None,
            is_readonly: false,
        })
    }

    async fn get_entry(&self, path: &str) -> AppResult<DirectoryEntry> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        // If it's a root of connection (e.g. ftp://id/)
        if remote_path == "/" || remote_path.is_empty() {
            let mut name = conn_id.clone();

            // Try to get the friendly label from ConnectionManager
            use crate::core::net::connections::ConnectionManager;
            if let Ok(conns) = ConnectionManager::load_connections_public() {
                if let Some(c) = conns.into_iter().find(|c| c.id == conn_id) {
                    name = c.label.clone();
                }
            }

            return Ok(DirectoryEntry {
                name,
                name_no_ext: conn_id.clone(),
                ext: "ftp".to_string(),
                path: path.to_string(),
                is_dir: true,
                size: 0,
                formatted_size: "".to_string(),
                modified: 0,
                formatted_date: "".to_string(),
                created: 0,
                formatted_created: "N/A".to_string(),
                owner: "N/A".to_string(),
                permissions: "N/A".to_string(),
                is_system: false,
                restricted: false,
                offline: false,
                has_subdirs: true,
            });
        }

        // Try to find in parent's cached listing
        let parent_path = if let Some(idx) = path.rfind('/') {
            if idx == (path.find("://").unwrap_or(0) + 2) {
                // It's a top-level file/folder in root
                &path[..(idx + 1)]
            } else {
                &path[..idx]
            }
        } else {
            path
        };

        if let Some(entries) = self.pool.get_cached_listing(parent_path).await {
            if let Some(entry) = entries.iter().find(|e| e.path == path) {
                return Ok(entry.clone());
            }
        }

        // Fallback: simplified entry if not cached (to keep Recent Activity fast)
        let name = path.split('/').next_back().unwrap_or("unknown").to_string();
        Ok(DirectoryEntry {
            name: name.clone(),
            name_no_ext: name.clone(),
            ext: "".to_string(),
            path: path.to_string(),
            is_dir: true, // assume dir if unknown for now
            size: 0,
            formatted_size: "".to_string(),
            modified: 0,
            formatted_date: "".to_string(),
            created: 0,
            formatted_created: "N/A".to_string(),
            owner: "N/A".to_string(),
            permissions: "N/A".to_string(),
            is_system: false,
            restricted: false,
            offline: false,
            has_subdirs: true,
        })
    }

    async fn calculate_folder_size(&self, _path: &str) -> AppResult<FolderSizeResult> {
        Err(AppError::Vfs("Not implemented for FTP".to_string()))
    }

    async fn calculate_file_hash(&self, _path: &str, _algo: &str) -> AppResult<String> {
        Err(AppError::Vfs("Not implemented for FTP".to_string()))
    }

    async fn download_file(&self, path: &str) -> AppResult<Vec<u8>> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                let mut data_stream = stream
                    .retr_as_stream(&rp)
                    .await
                    .map_err(|e| AppError::Vfs(format!("FTP RETR failed: {}", e)))?;

                let mut buffer = Vec::new();
                use tokio::io::AsyncReadExt;
                data_stream
                    .read_to_end(&mut buffer)
                    .await
                    .map_err(|e| AppError::Vfs(e.to_string()))?;

                stream
                    .finalize_retr_stream(data_stream)
                    .await
                    .map_err(|e| AppError::Vfs(e.to_string()))?;

                Ok((buffer, stream))
            }
        })
        .await
    }

    async fn download_file_head(&self, path: &str, max_bytes: usize) -> AppResult<Vec<u8>> {
        use std::time::Duration;
        use tokio::io::AsyncReadExt;

        let (conn_id, remote_path) = FtpPool::parse_path(path);
        let mut stream = self.pool.acquire(&conn_id).await.map_err(AppError::Vfs)?;

        let data_stream = match stream.retr_as_stream(&remote_path).await {
            Ok(ds) => ds,
            Err(e) => {
                let _ = tokio::time::timeout(Duration::from_secs(1), stream.quit()).await;
                return Err(AppError::Vfs(format!("FTP RETR failed: {}", e)));
            }
        };

        let mut limited = data_stream.take(max_bytes as u64);
        let mut buffer = Vec::with_capacity(max_bytes.min(64 * 1024));
        let read_res =
            tokio::time::timeout(Duration::from_secs(15), limited.read_to_end(&mut buffer)).await;
        let inner_stream = limited.into_inner();

        match read_res {
            Ok(Ok(_)) => {
                if buffer.len() < max_bytes {
                    match tokio::time::timeout(
                        Duration::from_secs(3),
                        stream.finalize_retr_stream(inner_stream),
                    )
                    .await
                    {
                        Ok(Ok(())) => self.pool.release(&conn_id, stream).await,
                        _ => {
                            let _ =
                                tokio::time::timeout(Duration::from_secs(1), stream.quit()).await;
                        }
                    }
                } else {
                    drop(inner_stream);
                    let _ = tokio::time::timeout(Duration::from_secs(1), stream.quit()).await;
                }
                Ok(buffer)
            }
            Ok(Err(e)) => {
                drop(inner_stream);
                let _ = tokio::time::timeout(Duration::from_secs(1), stream.quit()).await;
                Err(AppError::Vfs(e.to_string()))
            }
            Err(_) => {
                drop(inner_stream);
                let _ = tokio::time::timeout(Duration::from_secs(1), stream.quit()).await;
                Err(AppError::Vfs("FTP preview read timed out".to_string()))
            }
        }
    }

    async fn upload_file(&self, path: &str, content: Vec<u8>) -> AppResult<()> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            let data = content.clone();
            async move {
                let mut cursor = std::io::Cursor::new(data);
                stream
                    .put_file(&rp, &mut cursor)
                    .await
                    .map(|_| ())
                    .map_err(|e| AppError::Vfs(format!("FTP PUT failed: {}", e)))?;
                Ok(((), stream))
            }
        })
        .await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(())
    }
}

/// Sort entries: folders first (optional), then by the given key and direction.
fn sort_entries(
    mut entries: Vec<DirectoryEntry>,
    sort_key: &str,
    sort_dir: &str,
    sort_grouped: bool,
) -> Vec<DirectoryEntry> {
    entries.sort_by(|a, b| {
        if sort_grouped {
            // Folders always first
            match (a.is_dir, b.is_dir) {
                (true, false) => return std::cmp::Ordering::Less,
                (false, true) => return std::cmp::Ordering::Greater,
                _ => {}
            }
        }

        let cmp = match sort_key {
            "name" => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
            "size" => a.size.cmp(&b.size),
            "modified" => a.modified.cmp(&b.modified),
            "type" => a.ext.cmp(&b.ext),
            _ => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
        };

        if sort_dir == "desc" {
            cmp.reverse()
        } else {
            cmp
        }
    });

    entries
}
