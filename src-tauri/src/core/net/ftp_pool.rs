use crate::core::net::connections::ConnectionManager;
use crate::models::DirectoryEntry;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};
use suppaftp::tokio::AsyncFtpStream;
use tokio::sync::Mutex;

/// A pooled FTP connection with timestamp tracking.
struct PooledConnection {
    stream: AsyncFtpStream,
    last_used: Instant,
}

/// Cached directory listing with expiration.
struct CachedListing {
    entries: Vec<DirectoryEntry>,
    created_at: Instant,
}

const CONNECTION_IDLE_TIMEOUT: Duration = Duration::from_secs(60);
const CACHE_TTL: Duration = Duration::from_secs(30);

pub struct FtpPool {
    connections: Arc<Mutex<HashMap<String, PooledConnection>>>,
    dir_cache: Arc<Mutex<HashMap<String, CachedListing>>>,
}

impl FtpPool {
    pub fn new() -> Self {
        Self {
            connections: Arc::new(Mutex::new(HashMap::new())),
            dir_cache: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    /// Clean up idle connections and expired cache entries.
    /// Called lazily during acquire() instead of a background task.
    async fn cleanup(&self) {
        // Clean idle connections
        let mut lock = self.connections.lock().await;
        let stale_keys: Vec<String> = lock
            .iter()
            .filter(|(_, c)| c.last_used.elapsed() > CONNECTION_IDLE_TIMEOUT)
            .map(|(k, _)| k.clone())
            .collect();

        let mut streams_to_quit = Vec::new();
        for key in stale_keys {
            if let Some(conn) = lock.remove(&key) {
                streams_to_quit.push(conn.stream);
            }
        }
        drop(lock);

        // Do the network quit operations without holding the pool lock
        for mut stream in streams_to_quit {
            let _ = tokio::time::timeout(std::time::Duration::from_secs(2), stream.quit()).await;
        }

        // Clean expired cache entries
        let mut cache_lock = self.dir_cache.lock().await;
        cache_lock.retain(|_, v| v.created_at.elapsed() < CACHE_TTL);
    }

    /// Parse a full FTP path into (connection_id, remote_path)
    pub fn parse_path(full_path: &str) -> (String, String) {
        let path_without_scheme = full_path.trim_start_matches("ftp://");

        match path_without_scheme.find('/') {
            Some(idx) => {
                let (id, path) = path_without_scheme.split_at(idx);
                let id = id.trim_end_matches('/').to_string();
                let path = if path.is_empty() {
                    "/".to_string()
                } else {
                    path.to_string()
                };
                (id, path)
            }
            None => (
                path_without_scheme.trim_end_matches('/').to_string(),
                "/".to_string(),
            ),
        }
    }

    /// Acquire an FTP connection. Reuses existing one or creates new.
    pub async fn acquire(&self, conn_id: &str) -> std::result::Result<AsyncFtpStream, String> {
        // Lazily clean up stale connections and cache
        self.cleanup().await;

        // Try to reuse an existing connection
        let mut stream_to_test = None;
        {
            let mut lock = self.connections.lock().await;
            if let Some(pooled) = lock.remove(conn_id) {
                stream_to_test = Some(pooled.stream);
            }
        } // lock released here!

        if let Some(mut stream) = stream_to_test {
            // Test if connection is alive with a NOOP outside the lock, using a timeout
            match tokio::time::timeout(std::time::Duration::from_secs(3), stream.noop()).await {
                Ok(Ok(_)) => {
                    return Ok(stream);
                }
                _ => {
                    // Connection died or timed out, will create a new one below
                    let _ = tokio::time::timeout(std::time::Duration::from_secs(1), stream.quit()).await;
                }
            }
        }

        // No pooled connection — create a new one
        self.create_connection(conn_id).await
    }

    /// Return a connection to the pool for reuse.
    pub async fn release(&self, conn_id: &str, stream: AsyncFtpStream) {
        let mut lock = self.connections.lock().await;
        lock.insert(
            conn_id.to_string(),
            PooledConnection {
                stream,
                last_used: Instant::now(),
            },
        );
    }

    /// Create a fresh FTP connection (connect + login).
    async fn create_connection(&self, conn_id: &str) -> std::result::Result<AsyncFtpStream, String> {
        let id_owned = conn_id.to_string();
        let conn = tokio::task::spawn_blocking(move || {
            ConnectionManager::load_connection_with_secret(&id_owned)
        })
        .await
        .map_err(|e| format!("Task join error: {}", e))??;

        let addr = format!("{}:{}", conn.host.trim(), conn.port);
        let mut stream = tokio::time::timeout(std::time::Duration::from_secs(10), AsyncFtpStream::connect(&addr))
            .await
            .map_err(|_| format!("FTP Connection timed out to {}", addr))?
            .map_err(|e| format!("FTP Connection failed to {}: {}", addr, e))?;

        let user = conn.username.as_deref().unwrap_or("anonymous");
        let pass = conn.password.as_deref().unwrap_or("guest");

        tokio::time::timeout(std::time::Duration::from_secs(10), stream.login(user, pass))
            .await
            .map_err(|_| "FTP Login timed out".to_string())?
            .map_err(|e| format!("FTP Login failed: {}", e))?;

        Ok(stream)
    }

    /// Get a cached directory listing if available and fresh.
    pub async fn get_cached_listing(&self, cache_key: &str) -> Option<Vec<DirectoryEntry>> {
        let lock = self.dir_cache.lock().await;
        if let Some(cached) = lock.get(cache_key) {
            if cached.created_at.elapsed() < CACHE_TTL {
                return Some(cached.entries.clone());
            }
        }
        None
    }

    /// Store a directory listing in the cache.
    pub async fn set_cached_listing(&self, cache_key: &str, entries: Vec<DirectoryEntry>) {
        let mut lock = self.dir_cache.lock().await;
        lock.insert(
            cache_key.to_string(),
            CachedListing {
                entries,
                created_at: Instant::now(),
            },
        );
    }

    /// Invalidate cache entries that start with the given prefix (e.g. after rename/delete).
    pub async fn invalidate_cache(&self, prefix: &str) {
        let mut lock = self.dir_cache.lock().await;
        lock.retain(|k, _| !k.starts_with(prefix));
    }

    /// Invalidate cache for the parent directory of a path.
    pub async fn invalidate_parent_cache(&self, path: &str) {
        let (conn_id, remote_path) = Self::parse_path(path);
        let parent = match remote_path.rfind('/') {
            Some(0) => format!("ftp://{}/", conn_id),
            Some(idx) => format!("ftp://{}{}", conn_id, &remote_path[..idx]),
            None => format!("ftp://{}/", conn_id),
        };
        self.invalidate_cache(&parent).await;
    }

    /// Disconnect a specific connection and remove from pool.
    #[allow(dead_code)]
    pub async fn disconnect(&self, conn_id: &str) {
        let mut lock = self.connections.lock().await;
        let mut to_quit = None;
        if let Some(conn) = lock.remove(conn_id) {
            to_quit = Some(conn.stream);
        }
        drop(lock);

        if let Some(mut stream) = to_quit {
             let _ = tokio::time::timeout(std::time::Duration::from_secs(2), stream.quit()).await;
        }

        // Also clear the cache for this connection
        let prefix = format!("ftp://{}", conn_id);
        self.invalidate_cache(&prefix).await;
    }
}

#[cfg(test)]
mod tests {
    use super::FtpPool;

    #[test]
    fn test_parse_path_nested() {
        assert_eq!(
            FtpPool::parse_path("ftp://conn1/dir/file.txt"),
            ("conn1".to_string(), "/dir/file.txt".to_string())
        );
    }

    #[test]
    fn test_parse_path_root_with_slash() {
        assert_eq!(
            FtpPool::parse_path("ftp://conn1/"),
            ("conn1".to_string(), "/".to_string())
        );
    }

    #[test]
    fn test_parse_path_root_without_slash() {
        assert_eq!(
            FtpPool::parse_path("ftp://conn1"),
            ("conn1".to_string(), "/".to_string())
        );
    }
}
