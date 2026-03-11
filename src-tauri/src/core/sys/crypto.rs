use aes_gcm::{
    aead::{Aead, KeyInit},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use sha2::{Digest, Sha256};

const SALT: &[u8] = b"FluxCommander_v1_conn_salt";

/// Derive a 256-bit key from the machine hostname + a fixed salt.
/// This ensures passwords are tied to this specific machine.
fn derive_key() -> [u8; 32] {
    let machine_id = hostname::get()
        .map(|h| h.to_string_lossy().to_string())
        .unwrap_or_else(|_| "fallback-flux-host".to_string());

    let mut hasher = Sha256::new();
    hasher.update(machine_id.as_bytes());
    hasher.update(SALT);
    let result = hasher.finalize();

    let mut key = [0u8; 32];
    key.copy_from_slice(&result);
    key
}

/// Encrypt a plaintext string. Returns a base64-encoded "nonce:ciphertext" string.
pub fn encrypt(plaintext: &str) -> Result<String, String> {
    let key = derive_key();
    let cipher =
        Aes256Gcm::new_from_slice(&key).map_err(|e| format!("Cipher init failed: {}", e))?;

    // Generate a random 96-bit nonce
    let nonce_bytes: [u8; 12] = rand_nonce();
    let nonce = Nonce::from_slice(&nonce_bytes);

    let ciphertext = cipher
        .encrypt(nonce, plaintext.as_bytes())
        .map_err(|e| format!("Encryption failed: {}", e))?;

    // Combine nonce + ciphertext and encode as base64
    let mut combined = Vec::with_capacity(12 + ciphertext.len());
    combined.extend_from_slice(&nonce_bytes);
    combined.extend_from_slice(&ciphertext);

    Ok(format!("ENC:{}", BASE64.encode(&combined)))
}

/// Decrypt a string produced by `encrypt`. Expects "ENC:base64data" format.
/// If the string doesn't start with "ENC:", it's treated as plaintext (migration).
pub fn decrypt(data: &str) -> Result<String, String> {
    if !data.starts_with("ENC:") {
        // Legacy plaintext password — return as-is
        return Ok(data.to_string());
    }

    let encoded = &data[4..];
    let combined = BASE64
        .decode(encoded)
        .map_err(|e| format!("Base64 decode failed: {}", e))?;

    if combined.len() < 12 {
        return Err("Invalid encrypted data: too short".to_string());
    }

    let (nonce_bytes, ciphertext) = combined.split_at(12);
    let key = derive_key();
    let cipher =
        Aes256Gcm::new_from_slice(&key).map_err(|e| format!("Cipher init failed: {}", e))?;

    let nonce = Nonce::from_slice(nonce_bytes);
    let plaintext = cipher
        .decrypt(nonce, ciphertext)
        .map_err(|_| "Decryption failed: wrong key or corrupted data".to_string())?;

    String::from_utf8(plaintext).map_err(|e| format!("UTF-8 decode failed: {}", e))
}

/// Generate a random 12-byte nonce using simple entropy sources.
fn rand_nonce() -> [u8; 12] {
    use std::collections::hash_map::DefaultHasher;
    use std::hash::{Hash, Hasher};
    use std::time::{SystemTime, UNIX_EPOCH};

    let time_ns = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();

    let thread_id = format!("{:?}", std::thread::current().id());
    let pid = std::process::id();

    let mut hasher = DefaultHasher::new();
    time_ns.hash(&mut hasher);
    thread_id.hash(&mut hasher);
    pid.hash(&mut hasher);
    let h1 = hasher.finish();

    // Second hash with different input
    let mut hasher2 = DefaultHasher::new();
    h1.hash(&mut hasher2);
    (time_ns.wrapping_add(1)).hash(&mut hasher2);
    let h2 = hasher2.finish();

    let mut nonce = [0u8; 12];
    nonce[..8].copy_from_slice(&h1.to_le_bytes());
    nonce[8..].copy_from_slice(&h2.to_le_bytes()[..4]);
    nonce
}
