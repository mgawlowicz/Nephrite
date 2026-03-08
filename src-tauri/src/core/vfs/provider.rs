use async_trait::async_trait;
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};

/// The core Virtual File System trait that all providers must implement.
#[async_trait]
pub trait VfsProvider: Send + Sync {
    /// The unique name of the provider scheme (e.g., "local", "smb", "ftp").
    fn scheme(&self) -> &'static str;

    /// Read the contents of a directory.
    async fn list_dir(&self, path: &str, sort_key: &str, sort_dir: &str, sort_grouped: bool) -> Result<Vec<DirectoryEntry>, String>;
    
    /// Create a new folder at the specified path.
    async fn create_folder(&self, path: &str) -> Result<(), String>;
    
    /// Create an empty file at the specified path.
    async fn create_file(&self, path: &str) -> Result<(), String>;
    
    /// Rename a file or folder. `new_name` is just the new file name, not a full path.
    async fn rename(&self, old_path: &str, new_name: &str) -> Result<(), String>;
    
    /// Delete a file or folder (preferably sending it to the trash).
    async fn delete(&self, path: &str) -> Result<(), String>;
    
    /// Get extended metadata for a file or folder (e.g., creation time, readonly status).
    async fn get_metadata(&self, path: &str) -> Result<ExtendedMetadata, String>;
    
    /// Calculate the total size of a folder recursively.
    async fn calculate_folder_size(&self, path: &str) -> Result<FolderSizeResult, String>;
    
    /// Calculate a hash (e.g., "md5", "sha256") for a file.
    async fn calculate_file_hash(&self, path: &str, algo: &str) -> Result<String, String>;

    /// Get a single DirectoryEntry for the given path.
    async fn get_entry(&self, path: &str) -> Result<DirectoryEntry, String>;

    /// Download a file and return its contents as a buffer.
    async fn download_file(&self, path: &str) -> Result<Vec<u8>, String>;

    /// Upload a file buffer to the specified path.
    #[allow(dead_code)]
    async fn upload_file(&self, path: &str, content: Vec<u8>) -> Result<(), String>;
}
