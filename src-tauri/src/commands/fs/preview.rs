use tauri::command;
use std::fs::File;
use std::io::Read;
use std::path::Path;

#[command]
pub fn fs_read_preview(path: String, max_size: u64) -> Result<String, String> {
    let p = Path::new(&path);
    if !p.is_file() {
        return Err("Not a file or does not exist".into());
    }

    let mut file = File::open(p).map_err(|e| e.to_string())?;
    let metadata = file.metadata().map_err(|e| e.to_string())?;
    
    let size_to_read = std::cmp::min(metadata.len(), max_size) as usize;
    let mut buffer = vec![0; size_to_read];
    
    file.read_exact(&mut buffer).map_err(|e| e.to_string())?;
    
    // Zwróć jako string (tekst). Dla znaków non-utf8 zastosuj utratę.
    let content = String::from_utf8_lossy(&buffer).into_owned();
    Ok(content)
}
