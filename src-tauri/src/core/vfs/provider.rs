use crate::error::AppResult;
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};
use async_trait::async_trait;

/// The core Virtual File System trait that all providers must implement.
#[async_trait]
pub trait VfsProvider: Send + Sync {
    /// The unique name of the provider scheme (e.g., "local", "smb", "ftp").
    fn scheme(&self) -> &'static str;

    /// Read the contents of a directory. Returns a stream of sequential chunks.
    async fn list_dir(
        &self,
        path: &str,
        sort_key: &str,
        sort_dir: &str,
        sort_grouped: bool,
    ) -> AppResult<tokio::sync::mpsc::Receiver<AppResult<Vec<DirectoryEntry>>>>;

    /// Create a new folder at the specified path. Returns the actual path created.
    async fn create_folder(&self, path: &str) -> AppResult<String>;

    /// Create an empty file at the specified path. Returns the actual path created.
    async fn create_file(&self, path: &str) -> AppResult<String>;

    /// Rename a file or folder. `new_name` is just the new file name, not a full path.
    async fn rename(&self, old_path: &str, new_name: &str) -> AppResult<()>;

    /// Delete a file or folder (preferably sending it to the trash).
    async fn delete(&self, path: &str) -> AppResult<()>;

    /// Get extended metadata for a file or folder (e.g., creation time, readonly status).
    async fn get_metadata(&self, path: &str) -> AppResult<ExtendedMetadata>;

    /// Calculate the total size of a folder recursively.
    async fn calculate_folder_size(&self, path: &str) -> AppResult<FolderSizeResult>;

    /// Calculate a hash (e.g., "md5", "sha256") for a file.
    async fn calculate_file_hash(&self, path: &str, algo: &str) -> AppResult<String>;

    /// Get a single DirectoryEntry for the given path.
    async fn get_entry(&self, path: &str) -> AppResult<DirectoryEntry>;

    /// Download a file and return its contents as a buffer.
    async fn download_file(&self, path: &str) -> AppResult<Vec<u8>>;

    /// Download at most `max_bytes` from the start of a file (for lightweight previews).
    async fn download_file_head(&self, path: &str, max_bytes: usize) -> AppResult<Vec<u8>> {
        let mut data = self.download_file(path).await?;
        data.truncate(max_bytes);
        Ok(data)
    }

    /// Upload a file buffer to the specified path.
    #[allow(dead_code)]
    async fn upload_file(&self, path: &str, content: Vec<u8>) -> AppResult<()>;
}
