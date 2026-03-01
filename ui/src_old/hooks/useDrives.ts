import { useFsStore } from "../store/fsStore";

export function useDrives() {
  return useFsStore((s) => s.drives);
}
