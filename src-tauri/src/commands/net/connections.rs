use crate::core::net::connections::ConnectionManager;
use crate::models::connections::ConnectionProfile;
use tauri::command;

#[command]
pub fn get_connections() -> Result<Vec<ConnectionProfile>, String> {
    ConnectionManager::load_connections()
}

#[command]
pub fn save_connection(profile: ConnectionProfile) -> Result<(), String> {
    ConnectionManager::save_connection(profile)
}

#[command]
pub fn remove_connection(id: String) -> Result<(), String> {
    ConnectionManager::remove_connection(&id)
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

    let mut stream = AsyncFtpStream::connect(&addr)
        .await
        .map_err(|e| format!("Connection failed: {}", e))?;

    let user = username.as_deref().unwrap_or("anonymous");
    let pass = password.as_deref().unwrap_or("guest");

    stream
        .login(user, pass)
        .await
        .map_err(|e| format!("Login failed: {}", e))?;

    let _ = stream.quit().await;

    Ok(format!("Connected successfully to {}", addr))
}
