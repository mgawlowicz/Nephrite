use crate::core::net::connections::ConnectionManager;
use crate::models::connections::ConnectionProfile;
use std::time::Duration;
use tauri::command;

#[command]
pub async fn get_connections() -> Result<Vec<ConnectionProfile>, String> {
    tokio::task::spawn_blocking(ConnectionManager::load_connections_public)
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[command]
pub async fn save_connection(profile: ConnectionProfile) -> Result<(), String> {
    tokio::task::spawn_blocking(move || ConnectionManager::save_connection(profile))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[command]
pub async fn remove_connection(id: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || ConnectionManager::remove_connection(&id))
        .await
        .map_err(|e| format!("Task join error: {}", e))?
}

#[command]
pub async fn test_ftp_connection(
    host: String,
    port: u16,
    username: Option<String>,
    password: Option<String>,
) -> Result<String, String> {
    use suppaftp::tokio::AsyncFtpStream;

    let addr = format!("{}:{}", host.trim(), port);

    let mut stream = tokio::time::timeout(Duration::from_secs(10), AsyncFtpStream::connect(&addr))
        .await
        .map_err(|_| format!("Connection timed out to {}", addr))?
        .map_err(|e| format!("Connection failed: {}", e))?;

    let user = username.as_deref().unwrap_or("anonymous");
    let pass = password.as_deref().unwrap_or("guest");

    tokio::time::timeout(Duration::from_secs(10), stream.login(user, pass))
        .await
        .map_err(|_| "Login timed out".to_string())?
        .map_err(|e| format!("Login failed: {}", e))?;

    let _ = tokio::time::timeout(Duration::from_secs(2), stream.quit()).await;

    Ok(format!("Connected successfully to {}", addr))
}
