// 1) Ikona na podstawie rodzaju
export const getIcon = (kind: "Disk" | "USB") =>
  kind === "Disk"
    ? "../assets/colored-icons/icons8-ssd-48.png"
    : "../assets/colored-icons/icons8-usb-48.png";

// 2) Normalizacja litery / nazwy wolumenu z mounta
//    - Windows: "C:\" -> "C:"
//    - macOS: "/Volumes/MyUSB" -> "MyUSB"
//    - Linux: "/media/user/MyUSB" -> "MyUSB"
export function formatDriveLabel(mount: string, removable: boolean): string {
  // Windows: "C:\" -> litera = "C:"
  // [A-Z]:\  albo [A-Z]: bez trailing backslash
  const winMatch = mount.match(/^([A-Z]):\\?$/i);
  if (winMatch) {
    const letter = `${winMatch[1].toUpperCase()}:`;
    return removable ? `USB (${letter})` : `Disk (${letter})`;
  }

  // macOS: /Volumes/MyUSB -> USB (MyUSB) / Disk (Macintosh HD)
  const macMatch = mount.match(/^\/Volumes\/(.+)$/);
  if (macMatch) {
    const name = macMatch[1];
    return removable ? `USB (${name})` : `Disk (${name})`;
  }

  // Linux: /media/user/MyUSB lub /run/media/user/MyUSB -> USB (MyUSB)
  const linuxMatch = mount.match(/^\/(?:media|run\/media)\/[^/]+\/(.+)$/);
  if (linuxMatch) {
    const name = linuxMatch[1];
    return removable ? `USB (${name})` : `Disk (${name})`;
  }

  // Fallback – nieznany format, pokaż jak jest
  return removable ? `USB (${mount})` : `Disk (${mount})`;
}


// 4) Helper do określenia typu na potrzeby ikony
export function driveKind(removable: boolean): "Disk" | "USB" {
  return removable ? "USB" : "Disk";
}
