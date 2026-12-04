#![allow(unsafe_code)]

#[cfg(windows)]
use windows::{
    core::PCWSTR,
    Win32::Foundation::HANDLE,
    Win32::Storage::FileSystem::{
        CreateFileW, FILE_ATTRIBUTE_ARCHIVE, FILE_ATTRIBUTE_COMPRESSED,
        FILE_ATTRIBUTE_DIRECTORY, FILE_ATTRIBUTE_HIDDEN, FILE_ATTRIBUTE_READONLY,
        FILE_ATTRIBUTE_REPARSE_POINT, FILE_ATTRIBUTE_SYSTEM, FILE_FLAG_BACKUP_SEMANTICS,
        FILE_SHARE_DELETE, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
    },
};

#[cfg(windows)]
pub fn check_access_windows(path: &str) -> bool {
    let wide_path: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        // Minimal access check for system directories: FILE_LIST_DIRECTORY (0x0001)
        let handle = CreateFileW(
            PCWSTR(wide_path.as_ptr()),
            0x0001,
            FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
            None,
            OPEN_EXISTING,
            FILE_FLAG_BACKUP_SEMANTICS,
            HANDLE::default(),
        );

        match handle {
            Ok(h) => {
                let _ = windows::Win32::Foundation::CloseHandle(h);
                true
            }
            Err(_) => false,
        }
    }
}

/// Formats raw Win32 `FILE_ATTRIBUTE_*` bitmask without issuing any extra filesystem syscalls.
#[cfg(windows)]
pub fn format_file_attributes(attrs: u32) -> String {
    let mut result = String::with_capacity(7);
    if (attrs & FILE_ATTRIBUTE_DIRECTORY.0) != 0 {
        result.push('D');
    }
    if (attrs & FILE_ATTRIBUTE_READONLY.0) != 0 {
        result.push('R');
    }
    if (attrs & FILE_ATTRIBUTE_HIDDEN.0) != 0 {
        result.push('H');
    }
    if (attrs & FILE_ATTRIBUTE_SYSTEM.0) != 0 {
        result.push('S');
    }
    if (attrs & FILE_ATTRIBUTE_ARCHIVE.0) != 0 {
        result.push('A');
    }
    if (attrs & FILE_ATTRIBUTE_REPARSE_POINT.0) != 0 {
        result.push('L');
    }
    if (attrs & FILE_ATTRIBUTE_COMPRESSED.0) != 0 {
        result.push('C');
    }
    result
}
