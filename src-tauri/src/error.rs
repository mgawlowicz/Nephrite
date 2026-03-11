use serde::Serialize;
use thiserror::Error;

#[derive(Error, Debug)]
pub enum AppError {
    #[error("I/O Error: {0}")]
    Io(#[from] std::io::Error),

    #[error("Path Error: {0}")]
    Path(String),

    #[error("VFS Error: {0}")]
    Vfs(String),

    #[error("Network Error: {0}")]
    Network(String),

    #[error("Operation cancelled")]
    Cancelled,

    #[error("Security Error: {0}")]
    Security(String),

    #[error("Other Error: {0}")]
    Other(String),
}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

impl From<String> for AppError {
    fn from(s: String) -> Self {
        AppError::Other(s)
    }
}

impl From<&str> for AppError {
    fn from(s: &str) -> Self {
        AppError::Other(s.to_string())
    }
}

pub type AppResult<T> = std::result::Result<T, AppError>;
