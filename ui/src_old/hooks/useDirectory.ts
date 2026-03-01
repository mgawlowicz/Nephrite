
import { useEffect, useMemo } from "react";
import { useFsStore } from "../store/fsStore";

export function useDirectory(dir: string) {
  const norm = useMemo(() => dir.replace(/\\/g, "/"), [dir]);

  const map = useFsStore((s) => s.entriesByDir[norm]);
  const ensure = useFsStore((s) => s.ensureWatched);
  const release = useFsStore((s) => s.releaseWatch);

  useEffect(() => {
    ensure(norm);
    return () => {
      release(norm);
    };
  }, [norm, ensure, release]);

  const entries = useMemo(() => {
    const arr = map ? Object.values(map) : [];
    // katalogi najpierw, potem pliki; sort alfabetyczny
    return arr.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.path.localeCompare(b.path);
    });
  }, [map]);

  return entries;
}
