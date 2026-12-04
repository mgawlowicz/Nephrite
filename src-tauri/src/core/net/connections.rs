use crate::core::sys::keyring_store;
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

    /// Loads connection profiles without exposing secrets over IPC.
    /// Any plaintext passwords found in legacy config files are migrated to OS keyring and stripped from disk.
    pub fn load_connections_public() -> Result<Vec<ConnectionProfile>, String> {
        let path = Self::get_config_path()?;
        let source_path = if path.exists() {
            path.clone()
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

        let mut dirty = source_path != path;

        for conn in &mut connections {
            if let Some(pw) = conn.password.take() {
                dirty = true;
                if !pw.is_empty() && !pw.starts_with("ENC:") {
                    let _ = keyring_store::set_password(&conn.id, &pw);
                }
            }
        }

        if dirty {
            Self::save_all(&connections)?;
        }

        Ok(connections)
    }

    /// Loads a single connection profile with its password resolved from the OS keyring (backend-only).
    pub fn load_connection_with_secret(id: &str) -> Result<ConnectionProfile, String> {
        let connections = Self::load_connections_public()?;
        let mut conn = connections
            .into_iter()
            .find(|c| c.id == id)
            .ok_or_else(|| format!("Connection profile '{}' not found", id))?;

        conn.password = keyring_store::get_password(&conn.id)?;
        Ok(conn)
    }

    pub fn save_connection(mut profile: ConnectionProfile) -> Result<(), String> {
        if let Some(ref pw) = profile.password {
            if !pw.is_empty() {
                keyring_store::set_password(&profile.id, pw)?;
            } else {
                let _ = keyring_store::delete_password(&profile.id);
            }
        }
        profile.password = None;

        let mut connections = Self::load_connections_public()?;
        if let Some(existing) = connections.iter_mut().find(|c| c.id == profile.id) {
            *existing = profile;
        } else {
            connections.push(profile);
        }

        Self::save_all(&connections)
    }

    pub fn remove_connection(id: &str) -> Result<(), String> {
        let mut connections = Self::load_connections_public()?;
        connections.retain(|c| c.id != id);
        Self::save_all(&connections)?;
        let _ = keyring_store::delete_password(id);
        Ok(())
    }

    /// Write connection metadata to disk without any passwords.
    fn save_all(connections: &[ConnectionProfile]) -> Result<(), String> {
        let sanitized: Vec<ConnectionProfile> = connections
            .iter()
            .cloned()
            .map(|mut conn| {
                conn.password = None;
                conn
            })
            .collect();

        let path = Self::get_config_path()?;
        let content = serde_json::to_string_pretty(&sanitized)
            .map_err(|e| format!("Failed to serialize connections: {}", e))?;

        fs::write(&path, content)
            .map_err(|e| format!("Failed to write connections file: {}", e))?;

        Ok(())
    }
}
