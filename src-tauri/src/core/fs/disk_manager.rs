
use sysinfo::Disks;
use crate::models::DiskInfo;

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
                mount_point,      // pełna ścieżka
                short_label,      // skrócona wersja
                total_space: disk.total_space(),
                available_space: disk.available_space(),
                removable: disk.is_removable(),
                file_system,
                is_read_only,
            }
        })
        .collect()
}
