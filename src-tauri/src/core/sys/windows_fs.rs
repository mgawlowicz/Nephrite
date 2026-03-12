#![allow(unsafe_code)]

#[cfg(windows)]
use windows::{
    core::PCWSTR,
    Win32::Foundation::HANDLE,
    Win32::Security::{
        Authorization::{GetNamedSecurityInfoW, SE_FILE_OBJECT},
        LookupAccountSidW, OWNER_SECURITY_INFORMATION, PSID,
    },
    Win32::Storage::FileSystem::{
        GetFileAttributesW, CreateFileW, FILE_ATTRIBUTE_ARCHIVE, FILE_ATTRIBUTE_COMPRESSED,
        FILE_ATTRIBUTE_DIRECTORY, FILE_ATTRIBUTE_HIDDEN, FILE_ATTRIBUTE_READONLY,
        FILE_ATTRIBUTE_REPARSE_POINT, FILE_ATTRIBUTE_SYSTEM, FILE_SHARE_READ, FILE_SHARE_WRITE,
        FILE_SHARE_DELETE, OPEN_EXISTING, FILE_FLAG_BACKUP_SEMANTICS,
    },
};

#[cfg(windows)]
pub fn check_access_windows(path: &str) -> bool {
    let wide_path: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        // We try to open the file/directory handle with minimal access.
        // For directories, FILE_LIST_DIRECTORY is enough to check if we can list it.
        // FILE_FLAG_BACKUP_SEMANTICS is required to open a handle to a directory.
        let handle = CreateFileW(
            PCWSTR(wide_path.as_ptr()),
            0x0001, // FILE_LIST_DIRECTORY / GENERIC_READ minimal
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

#[cfg(windows)]
pub fn get_file_owner(path: &str) -> String {
    let mut wide_path: Vec<u16> = path.encode_utf16().collect();
    if !path.starts_with(r"\\?\") && path.len() > 240 {
        wide_path = r"\\?\".encode_utf16().chain(wide_path).collect();
    }
    wide_path.push(0);

    let mut psid_owner: PSID = PSID::default();
    let mut security_descriptor = windows::Win32::Security::PSECURITY_DESCRIPTOR::default();

    unsafe {
        let result = GetNamedSecurityInfoW(
            PCWSTR(wide_path.as_ptr()),
            SE_FILE_OBJECT,
            OWNER_SECURITY_INFORMATION,
            Some(&mut psid_owner),
            None,
            None,
            None,
            &mut security_descriptor,
        );

        if result.is_err() {
            // Fallback for special system files that might be locked
            if path.to_lowercase().contains("hiberfil.sys") || 
               path.to_lowercase().contains("pagefile.sys") ||
               path.to_lowercase().contains("swapfile.sys") 
            {
                return "SYSTEM".to_string();
            }
            return "N/A".to_string();
        }

        let mut name: [u16; 256] = [0; 256];
        let mut name_len = name.len() as u32;
        let mut domain: [u16; 256] = [0; 256];
        let mut domain_len = domain.len() as u32;
        let mut sid_name_use = windows::Win32::Security::SidTypeUser;

        let lookup_result = LookupAccountSidW(
            PCWSTR::null(),
            psid_owner,
            windows::core::PWSTR(name.as_mut_ptr()),
            &mut name_len,
            windows::core::PWSTR(domain.as_mut_ptr()),
            &mut domain_len,
            &mut sid_name_use,
        );

        // Free the security descriptor buffer
        let _ = windows::Win32::Foundation::LocalFree(windows::Win32::Foundation::HLOCAL(security_descriptor.0 as _));

        if lookup_result.is_err() {
            return "Unknown".to_string();
        }

        String::from_utf16_lossy(&name[..name_len as usize])
    }
}

#[cfg(windows)]
pub fn get_file_attributes_string(path: &str) -> String {
    let wide_path: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    let attrs = unsafe { GetFileAttributesW(PCWSTR(wide_path.as_ptr())) };

    if attrs == 0xFFFFFFFF {
        return "".to_string();
    }

    let mut result = String::new();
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

#[cfg(not(windows))]
pub fn get_file_owner(_path: &str) -> String {
    "N/A".to_string()
}

#[cfg(not(windows))]
pub fn get_file_attributes_string(_path: &str) -> String {
    "".to_string()
}
