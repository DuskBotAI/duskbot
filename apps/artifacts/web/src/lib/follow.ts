/**
 * Which version the editor shows. `pinned` is a version the person picked; null while they follow the latest, so a
 * save that lands (a live snapshot, a bot's edit) moves them along with it instead of leaving them on an old one.
 */
export function viewedVersion(pinned: number | null, head: number): { viewing: number; atHead: boolean } {
  const viewing = pinned === null || pinned >= head ? head : pinned;
  return { viewing, atHead: viewing === head };
}

/** Picking the latest (or anything newer) means following it from now on. */
export function pinFor(n: number, head: number): number | null {
  return n >= head ? null : n;
}

/** Whether the newest version in a list is ahead of the head the page loaded with. */
export function headBehind(head: number, versions: ReadonlyArray<{ n: number }>): boolean {
  return (versions[0]?.n ?? 0) > head;
}
