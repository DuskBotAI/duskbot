import { useCallback, useEffect, useState } from "react";
import {
  mergeSectionOrder, orderedSidebarSections, SIMPLE_FIRST_SECTION_IDS, SIMPLE_LAST_SECTION_IDS, simpleOrderedSections, userSectionId, userSectionName,
} from "@/lib/sidebar-layout";
import {
  loadSectionOrder, loadSimpleSectionOrder, saveSimpleSectionOrder, SIDEBAR_SECTION_ORDER_KEY, SIMPLE_SIDEBAR_SECTION_ORDER_KEY,
} from "@/lib/sidebar-preferences";
import { pullSyncedPrefs, pushSyncedPrefsSoon } from "@/lib/synced-prefs";

const ORDER_KEYS = [SIDEBAR_SECTION_ORDER_KEY, SIMPLE_SIDEBAR_SECTION_ORDER_KEY];

type Saved = { order: string[]; simple: string[] };

/** The folders in the order the desktop's sidebar shows them: `natural` is the workspace's own order of departments. */
export function orderedFolders(natural: readonly string[], saved: Saved): string[] {
  const ids = orderedSidebarSections(natural.map(userSectionId), saved.order);
  return simpleOrderedSections(ids, saved.simple).flatMap((id) => {
    const name = userSectionName(id);
    return name === null ? [] : [name];
  });
}

/** The desktop's saved order with these folders put in this order, its own sections where its sidebar keeps them. */
export function reorderedFolders(simple: readonly string[], names: readonly string[]): string[] {
  return mergeSectionOrder([...simple], [...SIMPLE_FIRST_SECTION_IDS, ...names.map(userSectionId), ...SIMPLE_LAST_SECTION_IDS]);
}

/** Where a lifted folder lands among the others (in order, `above` for those that were above it): it passes one going
 * up when its top edge crosses that folder's middle, and one going down when its bottom edge does, so a tall folder
 * moves past a short one as readily as the other way round. */
export function folderSlot(others: readonly { middle: number; above: boolean }[], top: number, bottom: number): number {
  return others.filter((other) => other.above ? other.middle <= top : other.middle < bottom).length;
}

/** A list moved: `from` taken out and put at `to` (an index among the others). */
export function moveTo<T>(list: readonly T[], from: number, to: number): T[] {
  const next = list.filter((_, index) => index !== from);
  next.splice(to, 0, list[from]!);
  return next;
}

const read = (): Saved => ({ order: loadSectionOrder(), simple: loadSimpleSectionOrder() });

/** The folder order this phone shares with the person's desktop: read from the server on open and whenever another
 * screen changes it, and sent back when it is changed here. */
export function useFolderOrder(): { saved: Saved; save: (names: readonly string[]) => void } {
  const [saved, setSaved] = useState(read);
  useEffect(() => {
    const changed = (event: StorageEvent) => { if (event.key === null || ORDER_KEYS.includes(event.key)) setSaved(read()); };
    window.addEventListener("storage", changed);
    void pullSyncedPrefs(ORDER_KEYS).then(() => setSaved(read()));
    return () => window.removeEventListener("storage", changed);
  }, []);
  const save = useCallback((names: readonly string[]) => {
    const simple = reorderedFolders(loadSimpleSectionOrder(), names);
    saveSimpleSectionOrder(simple);
    setSaved(read());
    pushSyncedPrefsSoon([SIMPLE_SIDEBAR_SECTION_ORDER_KEY]);
  }, []);
  return { saved, save };
}
