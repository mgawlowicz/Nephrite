use crate::core::sys::crypto;
use crate::models::connections::ConnectionProfile;
use std::fs;
use std::path::PathBuf;

pub struct ConnectionManager;

impl ConnectionManager {
    fn get_config_path() -> Result<PathBuf, String> {
        let mut path = crate::core::app_paths::config_dir()?;
        path.push("connections.json");
        Ok(path)
    }

    fn legacy_config_path() -> Option<PathBuf> {
        dirs::config_dir().map(|mut p| {
            p.push("FluxCommander");
            p.push("connections.json");
            p
        })
    }

    pub fn load_connections() -> Result<Vec<ConnectionProfile>, String> {
        let path = Self::get_config_path()?;
        let source_path = if path.exists() {
            path
        } else if let Some(legacy) = Self::legacy_config_path().filter(|p| p.exists()) {
            legacy
        } else {
            return Ok(Vec::new());
        };

        let content = fs::read_to_string(&source_path)
            .map_err(|e| format!("Failed to read connections file: {}", e))?;

        if content.trim().is_empty() {
            return Ok(Vec::new());
        }

        let mut connections: Vec<ConnectionProfile> = serde_json::from_str(&content)
            .map_err(|e| format!("Failed to parse connections data: {}", e))?;

        // Decrypt passwords on load
        for conn in &mut connections {
            if let Some(ref encrypted_pw) = conn.password {
                if let Ok(plain) = crypto::decrypt(encrypted_pw) {
                    conn.password = Some(plain);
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
        let encrypted: Vec<ConnectionProfile> = connections
            .into_iter()
            .map(|mut conn| {
                if let Some(ref plain_pw) = conn.password {
                    if !plain_pw.is_empty() {
                        if let Ok(enc) = crypto::encrypt(plain_pw) {
                            conn.password = Some(enc);
                        }
                    }
                }
                conn
            })
            .collect();

        let path = Self::get_config_path()?;
        let content = serde_json::to_string_pretty(&encrypted)
            .map_err(|e| format!("Failed to serialize connections: {}", e))?;

        fs::write(&path, content)
            .map_err(|e| format!("Failed to write connections file: {}", e))?;

        Ok(())
    }
}
