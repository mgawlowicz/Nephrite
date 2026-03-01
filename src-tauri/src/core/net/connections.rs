use std::fs;
use std::path::PathBuf;
use crate::models::connections::ConnectionProfile;
use crate::core::sys::crypto;

pub struct ConnectionManager;

impl ConnectionManager {
    fn get_config_path() -> Result<PathBuf, String> {
        let mut path = dirs::config_dir()
            .ok_or("Could not find config directory")?;
        path.push("FluxCommander");
        if !path.exists() {
            let _ = fs::create_dir_all(&path);
        }
        path.push("connections.json");
        Ok(path)
    }

    pub fn load_connections() -> Result<Vec<ConnectionProfile>, String> {
        let path = Self::get_config_path()?;
        if !path.exists() {
            return Ok(Vec::new());
        }

        let content = fs::read_to_string(&path)
            .map_err(|e| format!("Failed to read connections file: {}", e))?;

        if content.trim().is_empty() {
            return Ok(Vec::new());
        }

        let mut connections: Vec<ConnectionProfile> = serde_json::from_str(&content)
            .map_err(|e| format!("Failed to parse connections data: {}", e))?;

        // Decrypt passwords on load
        for conn in &mut connections {
            if let Some(ref encrypted_pw) = conn.password {
                match crypto::decrypt(encrypted_pw) {
                    Ok(plain) => conn.password = Some(plain),
                    Err(_) => {} // Keep as-is if decryption fails
                }
            }
        }

        Ok(connections)
    }

    pub fn save_connection(profile: ConnectionProfile) -> Result<(), String> {
        let mut connections = Self::load_connections()?;

        // Update or insert
        if let Some(existing) = connections.iter_mut().find(|c| c.id == profile.id) {
            *existing = profile;
        } else {
            connections.push(profile);
        }

        Self::save_all(connections)
    }

    pub fn remove_connection(id: &str) -> Result<(), String> {
        let mut connections = Self::load_connections()?;
        connections.retain(|c| c.id != id);
        Self::save_all(connections)
    }

    /// Write all connections to disk with passwords encrypted.
    fn save_all(connections: Vec<ConnectionProfile>) -> Result<(), String> {
        // Encrypt passwords before saving
        let encrypted: Vec<ConnectionProfile> = connections.into_iter().map(|mut conn| {
            if let Some(ref plain_pw) = conn.password {
                if !plain_pw.is_empty() {
                    if let Ok(enc) = crypto::encrypt(plain_pw) {
                        conn.password = Some(enc);
                    }
                }
            }
            conn
        }).collect();

        let path = Self::get_config_path()?;
        let content = serde_json::to_string_pretty(&encrypted)
            .map_err(|e| format!("Failed to serialize connections: {}", e))?;

        fs::write(&path, content)
            .map_err(|e| format!("Failed to write connections file: {}", e))?;

        Ok(())
    }
}
