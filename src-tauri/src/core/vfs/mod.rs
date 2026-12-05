pub mod ftp;
pub mod local;
pub mod provider;
pub mod virtual_collection;

use std::collections::HashMap;
use std::sync::Arc;

use crate::core::db::Database;
use crate::error::{AppError, AppResult};
use crate::models::{DirectoryEntry, ExtendedMetadata, FolderSizeResult};
use local::LocalProvider;
use provider::VfsProvider;
use virtual_collection::VirtualCollectionProvider;

pub struct VfsRouter {
    providers: HashMap<String, Box<dyn VfsProvider>>,
}

impl VfsRouter {
    pub fn new(db: Arc<Database>) -> Self {
        let mut router = Self {
            providers: HashMap::new(),
        };

        let local = LocalProvider::new();
        router.register(Box::new(local));
        let ftp = ftp::FtpProvider::new();
        router.register(Box::new(ftp));

        let virt = VirtualCollectionProvider::new(db);
        router.register(Box::new(virt));

        router
    }

    pub fn register(&mut self, provider: Box<dyn VfsProvider>) {
        self.providers
            .insert(provider.scheme().to_string(), provider);
    }

    fn get_provider(&self, path: &str) -> AppResult<&dyn VfsProvider> {
        if let Some(pos) = path.find("://") {
            let scheme = &path[..pos];
            if let Some(provider) = self.providers.get(scheme) {
                return Ok(provider.as_ref());
            }
            return Err(AppError::Vfs(format!(
                "No VFS provider registered for scheme: {}",
                scheme
            )));
        }

        // Default to local
        if let Some(provider) = self.providers.get("local") {
            return Ok(provider.as_ref());
        }

        Err(AppError::Vfs("Local VFS provider not found".to_string()))
    }

    // --- Proxy Methods (Now Async) ---

    pub async fn list_dir(
        &self,
        path: &str,
        sort_key: &str,
        sort_dir: &str,
        sort_grouped: bool,
    ) -> AppResult<tokio::sync::mpsc::Receiver<AppResult<Vec<DirectoryEntry>>>> {
        self.get_provider(path)?
            .list_dir(path, sort_key, sort_dir, sort_grouped)
            .await
    }

    pub async fn create_folder(&self, path: &str) -> AppResult<String> {
        self.get_provider(path)?.create_folder(path).await
    }

    pub async fn create_file(&self, path: &str) -> AppResult<String> {
        self.get_provider(path)?.create_file(path).await
    }

    pub async fn rename(&self, old_path: &str, new_name: &str) -> AppResult<()> {
        self.get_provider(old_path)?
            .rename(old_path, new_name)
            .await
    }

    pub async fn delete(&self, path: &str) -> AppResult<()> {
        self.get_provider(path)?.delete(path).await
    }

    pub async fn get_metadata(&self, path: &str) -> AppResult<ExtendedMetadata> {
        self.get_provider(path)?.get_metadata(path).await
    }

    pub async fn get_entry(&self, path: &str) -> AppResult<DirectoryEntry> {
        self.get_provider(path)?.get_entry(path).await
    }

    pub async fn calculate_folder_size(&self, path: &str) -> AppResult<FolderSizeResult> {
        self.get_provider(path)?.calculate_folder_size(path).await
    }

    pub async fn calculate_file_hash(&self, path: &str, algo: &str) -> AppResult<String> {
        self.get_provider(path)?
            .calculate_file_hash(path, algo)
            .await
    }

    pub async fn download_file(&self, path: &str) -> AppResult<Vec<u8>> {
        self.get_provider(path)?.download_file(path).await
    }

    pub async fn download_file_head(&self, path: &str, max_bytes: usize) -> AppResult<Vec<u8>> {
        self.get_provider(path)?
            .download_file_head(path, max_bytes)
            .await
    }

    #[allow(dead_code)]
    pub async fn upload_file(&self, path: &str, content: Vec<u8>) -> AppResult<()> {
        self.get_provider(path)?.upload_file(path, content).await
    }
}
