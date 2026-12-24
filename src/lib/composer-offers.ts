import { useEffect, useRef } from "react";

const offered = new Map<string, File[]>();
const listeners = new Map<string, Set<() => void>>();

/** Files for a chat's composer from outside it (the phone's share sheet): its composer takes them as picked files,
 * now if it is on screen, else once it mounts. */
export function offerComposerFiles(draftId: string, files: readonly File[]): void {
  if (!files.length) return;
  offered.set(draftId, [...(offered.get(draftId) ?? []), ...files]);
  for (const listener of listeners.get(draftId) ?? []) listener();
}

export function useOfferedComposerFiles(draftId: string, take: (files: File[]) => void): void {
  const latest = useRef(take);
  latest.current = take;
  useEffect(() => {
    const drain = () => {
      const files = offered.get(draftId);
      if (!files?.length) return;
      offered.delete(draftId);
      latest.current(files);
    };
    const set = listeners.get(draftId) ?? new Set();
    set.add(drain);
    listeners.set(draftId, set);
    drain();
    return () => { set.delete(drain); if (!set.size) listeners.delete(draftId); };
  }, [draftId]);
}
