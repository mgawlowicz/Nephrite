use async_trait::async_trait;
use std::sync::Arc;
use crate::core::vfs::provider::VfsProvider;
use crate::core::net::ftp_pool::FtpPool;
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};
use chrono::Utc;

pub struct FtpProvider {
    pool: Arc<FtpPool>,
}

impl FtpProvider {
    pub fn new() -> Self {
        Self {
            pool: Arc::new(FtpPool::new()),
        }
    }

    // Helper to parse FTP date: "Jan", "Feb", ...
    fn parse_ftp_month(&self, m: &str) -> u32 {
        match m {
            "Jan" => 1, "Feb" => 2, "Mar" => 3, "Apr" => 4, "May" => 5, "Jun" => 6,
            "Jul" => 7, "Aug" => 8, "Sep" => 9, "Oct" => 10, "Nov" => 11, "Dec" => 12,
            _ => 1,
        }
    }

    fn parse_list_line(&self, line: &str, parent_full_path: &str) -> Option<DirectoryEntry> {
        if line.trim().is_empty() {
            return None;
        }

        let mut parts = line.split_whitespace();
        let permissions = parts.next()?;
        let _links = parts.next()?;
        let _owner = parts.next()?;
        let _group = parts.next()?;
        let size_str = parts.next()?;
        let month_str = parts.next()?;
        let day_str = parts.next()?;
        let time_or_year = parts.next()?;

        let remainder: Vec<&str> = parts.collect();
        let name = remainder.join(" ");

        if name == "." || name == ".." {
            return None;
        }

        let is_dir = permissions.starts_with('d');
        let size: u64 = size_str.parse().unwrap_or(0);

        let path = if parent_full_path.ends_with('/') {
            format!("{}{}", parent_full_path, name)
        } else {
            format!("{}/{}", parent_full_path, name)
        };

        let ext = if is_dir {
            "".to_string()
        } else {
            std::path::Path::new(&name)
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_string()
        };

        let name_no_ext = if is_dir {
            name.clone()
        } else {
            std::path::Path::new(&name)
                .file_stem()
                .and_then(|s| s.to_str())
                .unwrap_or(&name)
                .to_string()
        };

        let day: u32 = day_str.parse().unwrap_or(1);
        let month = self.parse_ftp_month(month_str);

        let (year, hour, min): (i32, u32, u32) = if time_or_year.contains(':') {
            let mut t_parts = time_or_year.split(':');
            let h: u32 = t_parts.next().and_then(|h| h.parse().ok()).unwrap_or(0);
            let m: u32 = t_parts.next().and_then(|m| m.parse().ok()).unwrap_or(0);
            (Utc::now().format("%Y").to_string().parse::<i32>().unwrap_or(2024), h, m)
        } else {
            (time_or_year.parse().unwrap_or(2024), 0, 0)
        };

        let modified_ts = match chrono::NaiveDate::from_ymd_opt(year, month, day) {
            Some(d) => match d.and_hms_opt(hour, min, 0) {
                Some(dt) => dt.and_utc().timestamp() as u64,
                None => Utc::now().timestamp() as u64,
            },
            None => Utc::now().timestamp() as u64,
        };

        Some(DirectoryEntry {
            name: name.clone(),
            name_no_ext,
            ext,
            path,
            is_dir,
            size,
            formatted_size: if is_dir { "".to_string() } else { DirectoryEntry::format_size(size) },
            modified: modified_ts,
            formatted_date: DirectoryEntry::format_date(modified_ts),
            is_system: false,
            restricted: false,
            has_subdirs: is_dir,
        })
    }

    /// Perform an operation with auto-reconnect on failure.
    async fn with_connection<F, Fut, T>(&self, conn_id: &str, op: F) -> Result<T, String>
    where
        F: Fn(suppaftp::tokio::AsyncFtpStream) -> Fut + Clone,
        Fut: std::future::Future<Output = Result<(T, suppaftp::tokio::AsyncFtpStream), String>>,
    {
        // First attempt with pooled connection
        let stream = self.pool.acquire(conn_id).await?;
        match (op.clone())(stream).await {
            Ok((result, stream)) => {
                self.pool.release(conn_id, stream).await;
                Ok(result)
            }
            Err(_first_err) => {
                // Connection might have died — force reconnect
                let stream = self.pool.acquire(conn_id).await?;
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

    async fn list_dir(&self, path: &str, sort_key: &str, sort_dir: &str, sort_grouped: bool) -> Result<Vec<DirectoryEntry>, String> {
        // Check cache first
        if let Some(cached) = self.pool.get_cached_listing(path).await {
            return Ok(sort_entries(cached, sort_key, sort_dir, sort_grouped));
        }

        let (conn_id, remote_path) = FtpPool::parse_path(path);
        let remote_path_clone = remote_path.clone();
        let path_owned = path.to_string();

        let list_output: Vec<String> = self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path_clone.clone();
            async move {
                stream.cwd(&rp)
                    .await
                    .map_err(|e| format!("FTP CWD failed to {}: {}", rp, e))?;

                let output = stream.list(None)
                    .await
                    .map_err(|e| format!("FTP LIST failed: {}", e))?;

                Ok((output, stream))
            }
        }).await?;

        let mut entries = Vec::new();
        for line in list_output {
            if let Some(entry) = self.parse_list_line(&line, &path_owned) {
                entries.push(entry);
            }
        }

        // Cache the unsorted entries
        self.pool.set_cached_listing(&path_owned, entries.clone()).await;
 
        Ok(sort_entries(entries, sort_key, sort_dir, sort_grouped))
    }

    async fn create_folder(&self, path: &str) -> Result<(), String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                stream.mkdir(&rp)
                    .await
                    .map_err(|e| format!("FTP MKDIR failed: {}", e))?;
                Ok(((), stream))
            }
        }).await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(())
    }

    async fn create_file(&self, path: &str) -> Result<(), String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                let mut cursor = std::io::Cursor::new(Vec::<u8>::new());
                stream.put_file(&rp, &mut cursor)
                    .await
                    .map(|_| ())
                    .map_err(|e| format!("FTP create file failed: {}", e))?;
                Ok(((), stream))
            }
        }).await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(())
    }

    async fn rename(&self, old_path: &str, new_name: &str) -> Result<(), String> {
        let (conn_id, old_remote_path) = FtpPool::parse_path(old_path);

        let new_remote_path = match old_remote_path.rfind('/') {
            Some(idx) => format!("{}/{}", &old_remote_path[..idx], new_name),
            None => format!("/{}", new_name),
        };

        self.with_connection(&conn_id, move |mut stream| {
            let old_rp = old_remote_path.clone();
            let new_rp = new_remote_path.clone();
            async move {
                stream.rename(&old_rp, &new_rp)
                    .await
                    .map(|_| ())
                    .map_err(|e| format!("FTP RENAME failed: {}", e))?;
                Ok(((), stream))
            }
        }).await?;

        self.pool.invalidate_parent_cache(old_path).await;
        Ok(())
    }

    async fn delete(&self, path: &str) -> Result<(), String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                if let Err(_) = stream.rm(&rp).await {
                    stream.rmdir(&rp)
                        .await
                        .map_err(|e| format!("FTP RM/RMDIR failed: {}", e))?;
                }
                Ok(((), stream))
            }
        }).await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(())
    }

    async fn get_metadata(&self, _path: &str) -> Result<ExtendedMetadata, String> {
        Ok(ExtendedMetadata { created: None, accessed: None, is_readonly: false })
    }

    async fn get_entry(&self, path: &str) -> Result<DirectoryEntry, String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);
        
        // If it's a root of connection (e.g. ftp://id/)
        if remote_path == "/" || remote_path.is_empty() {
            let mut name = conn_id.clone();
            
            // Try to get the friendly label from ConnectionManager
            use crate::core::net::connections::ConnectionManager;
            if let Ok(conns) = ConnectionManager::load_connections() {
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
                is_system: false,
                restricted: false,
                has_subdirs: true,
            });
        }

        // Try to find in parent's cached listing
        let parent_path = if let Some(idx) = path.rfind('/') {
            if idx == (path.find("://").unwrap_or(0) + 2) {
                // It's a top-level file/folder in root
                &path[..(idx+1)]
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
        let name = path.split('/').last().unwrap_or("unknown").to_string();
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
            is_system: false,
            restricted: false,
            has_subdirs: true,
        })
    }

    async fn calculate_folder_size(&self, _path: &str) -> Result<FolderSizeResult, String> {
        Err("Not implemented for FTP".to_string())
    }

    async fn calculate_file_hash(&self, _path: &str, _algo: &str) -> Result<String, String> {
        Err("Not implemented for FTP".to_string())
    }

    async fn download_file(&self, path: &str) -> Result<Vec<u8>, String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            async move {
                let mut data_stream = stream.retr_as_stream(&rp)
                    .await
                    .map_err(|e| format!("FTP RETR failed: {}", e))?;

                let mut buffer = Vec::new();
                use tokio::io::AsyncReadExt;
                data_stream.read_to_end(&mut buffer).await.map_err(|e| e.to_string())?;

                stream.finalize_retr_stream(data_stream).await.map_err(|e| e.to_string())?;

                Ok((buffer, stream))
            }
        }).await
    }

    async fn upload_file(&self, path: &str, content: Vec<u8>) -> Result<(), String> {
        let (conn_id, remote_path) = FtpPool::parse_path(path);

        self.with_connection(&conn_id, move |mut stream| {
            let rp = remote_path.clone();
            let data = content.clone();
            async move {
                let mut cursor = std::io::Cursor::new(data);
                stream.put_file(&rp, &mut cursor)
                    .await
                    .map(|_| ())
                    .map_err(|e| format!("FTP PUT failed: {}", e))?;
                Ok(((), stream))
            }
        }).await?;

        self.pool.invalidate_parent_cache(path).await;
        Ok(())
    }
}

/// Sort entries: folders first (optional), then by the given key and direction.
fn sort_entries(mut entries: Vec<DirectoryEntry>, sort_key: &str, sort_dir: &str, sort_grouped: bool) -> Vec<DirectoryEntry> {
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
 
        if sort_dir == "desc" { cmp.reverse() } else { cmp }
    });
 
    entries
}
