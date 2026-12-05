use crate::models::DirectoryEntry;
use chrono::{Datelike, Utc};

pub fn parse_ftp_month(m: &str) -> u32 {
    match m {
        "Jan" => 1,
        "Feb" => 2,
        "Mar" => 3,
        "Apr" => 4,
        "May" => 5,
        "Jun" => 6,
        "Jul" => 7,
        "Aug" => 8,
        "Sep" => 9,
        "Oct" => 10,
        "Nov" => 11,
        "Dec" => 12,
        _ => 1,
    }
}

pub fn parse_list_line(line: &str, parent_full_path: &str) -> Option<DirectoryEntry> {
    if line.trim().is_empty() {
        return None;
    }

    let mut parts = line.split_whitespace();
    let permissions = parts.next()?;
    let _links = parts.next()?;
    let _owner = parts.next()?;
    let _group = parts.next()?;
    let size_str = parts.next()?;
    let month_str = parts.next()?;
    let day_str = parts.next()?;
    let time_or_year = parts.next()?;

    let remainder: Vec<&str> = parts.collect();
    let name = remainder.join(" ");

    if name == "." || name == ".." {
        return None;
    }

    let is_dir = permissions.starts_with('d');
    let size: u64 = size_str.parse().unwrap_or(0);

    let path = if parent_full_path.ends_with('/') {
        format!("{}{}", parent_full_path, name)
    } else {
        format!("{}/{}", parent_full_path, name)
    };

    let ext = if is_dir {
        "".to_string()
    } else {
        std::path::Path::new(&name)
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("")
            .to_string()
    };

    let name_no_ext = if is_dir {
        name.clone()
    } else {
        std::path::Path::new(&name)
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or(&name)
            .to_string()
    };

    let day: u32 = day_str.parse().unwrap_or(1);
    let month = parse_ftp_month(month_str);

    let (year, hour, min): (i32, u32, u32) = if time_or_year.contains(':') {
        let mut t_parts = time_or_year.split(':');
        let h: u32 = t_parts.next().and_then(|h| h.parse().ok()).unwrap_or(0);
        let m: u32 = t_parts.next().and_then(|m| m.parse().ok()).unwrap_or(0);
        (Utc::now().year(), h, m)
    } else {
        (time_or_year.parse().unwrap_or(Utc::now().year()), 0, 0)
    };

    let modified_ts = match chrono::NaiveDate::from_ymd_opt(year, month, day) {
        Some(d) => match d.and_hms_opt(hour, min, 0) {
            Some(dt) => dt.and_utc().timestamp() as u64,
            None => Utc::now().timestamp() as u64,
        },
        None => Utc::now().timestamp() as u64,
    };

    Some(DirectoryEntry {
        name: name.clone(),
        name_no_ext,
        ext,
        path,
        is_dir,
        size,
        formatted_size: if is_dir {
            "".to_string()
        } else {
            DirectoryEntry::format_size(size)
        },
        modified: modified_ts,
        formatted_date: DirectoryEntry::format_date(modified_ts),
        created: 0, // FTP usually doesn't provide creation time easily
        formatted_created: "N/A".to_string(),
        owner: _owner.to_string(),
        permissions: permissions.to_string(),
        is_system: false,
        restricted: false,
        offline: false,
        has_subdirs: is_dir,
    })
}

#[cfg(test)]
mod tests {
    use super::parse_list_line;

    #[test]
    fn test_parse_file_with_spaces() {
        let line = "-rw-r--r-- 1 user group 2048 Jan 15 10:30 my report final.txt";
        let entry = parse_list_line(line, "ftp://conn1/docs").expect("should parse file");
        assert!(!entry.is_dir);
        assert_eq!(entry.name, "my report final.txt");
        assert_eq!(entry.name_no_ext, "my report final");
        assert_eq!(entry.ext, "txt");
        assert_eq!(entry.size, 2048);
        assert_eq!(entry.path, "ftp://conn1/docs/my report final.txt");
    }

    #[test]
    fn test_parse_directory() {
        let line = "drwxr-xr-x 2 root wheel 4096 Feb 03 2024 backup dir";
        let entry = parse_list_line(line, "ftp://conn1/").expect("should parse dir");
        assert!(entry.is_dir);
        assert_eq!(entry.name, "backup dir");
        assert_eq!(entry.path, "ftp://conn1/backup dir");
    }

    #[test]
    fn test_skip_dot_entries() {
        assert!(parse_list_line("drwxr-xr-x 2 root root 4096 Jan 01 12:00 .", "ftp://conn1/").is_none());
        assert!(parse_list_line("drwxr-xr-x 2 root root 4096 Jan 01 12:00 ..", "ftp://conn1/").is_none());
        assert!(parse_list_line("   ", "ftp://conn1/").is_none());
    }
}
