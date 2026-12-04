use keyring::Entry;

const SERVICE_NAME: &str = "com.office.fluxcommander.connections";

pub fn set_password(connection_id: &str, password: &str) -> Result<(), String> {
    let entry = Entry::new(SERVICE_NAME, connection_id)
        .map_err(|e| format!("Keyring entry error: {}", e))?;
    entry
        .set_password(password)
        .map_err(|e| format!("Failed to store password in OS keyring: {}", e))
}

pub fn get_password(connection_id: &str) -> Result<Option<String>, String> {
    let entry = Entry::new(SERVICE_NAME, connection_id)
        .map_err(|e| format!("Keyring entry error: {}", e))?;
    match entry.get_password() {
        Ok(pw) => Ok(Some(pw)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(format!("Failed to read password from OS keyring: {}", e)),
    }
}

pub fn delete_password(connection_id: &str) -> Result<(), String> {
    let entry = Entry::new(SERVICE_NAME, connection_id)
        .map_err(|e| format!("Keyring entry error: {}", e))?;
    match entry.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("Failed to delete password from OS keyring: {}", e)),
    }
}
