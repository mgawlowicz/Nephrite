use crate::models::DiskInfo;
use sysinfo::Disks;

pub fn get_disks(disks: &mut Disks) -> Vec<DiskInfo> {
    disks.refresh_list();

    disks
        .iter()
        .map(|disk| {
            let label = if disk.is_removable() { "USB" } else { "Disk" };

            let mount_point = disk.mount_point().to_string_lossy().to_string();

            // ✅ Usuń końcowy separator dla short_label
            let short_label = if cfg!(target_os = "windows") {
                mount_point
                    .trim_end_matches('\\')
                    .trim_end_matches('/')
                    .to_string()
            } else {
                mount_point.clone()
            };

            let display_name = format!("{} ({})", label, short_label);

            let file_system = disk.file_system().to_string_lossy().into_owned();
            let is_read_only = false; // sysinfo 0.30+ doesn't expose is_read_only directly

            DiskInfo {
                name: display_name,
                mount_point, // pełna ścieżka
                short_label, // skrócona wersja
                total_space: disk.total_space(),
                available_space: disk.available_space(),
                removable: disk.is_removable(),
                file_system,
                is_read_only,
            }
        })
        .collect()
}
pub fn get_available_space(path: &str) -> Option<u64> {
    let disks = Disks::new_with_refreshed_list();
    get_available_space_from_disks(&disks, path)
}

pub fn get_available_space_from_disks(disks: &Disks, path: &str) -> Option<u64> {
    let path_buf = std::path::Path::new(path);

    // Sortuj dyski po długości punktu montowania malejąco, aby znaleźć najdokładniejszy mount
    let mut disk_list: Vec<_> = disks.iter().collect();
    disk_list.sort_by_key(|d| d.mount_point().as_os_str().len());
    disk_list.reverse();

    for disk in disk_list {
        if path_buf.starts_with(disk.mount_point()) {
            return Some(disk.available_space());
        }
    }
    None
}
