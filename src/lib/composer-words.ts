/** Where a native composer's field draws its words, in the page's own coordinates, and at what text size: the page's
 * own field is hidden under it there, so a sent bubble starts from these. */
export type ComposerWords = { x: number; y: number; w: number; h: number; size: number };

let latest: ComposerWords | null = null;

export function noteComposerWords(words: ComposerWords | null): void {
  latest = words && [words.x, words.y, words.w, words.h, words.size].every(Number.isFinite) && words.w > 0 && words.h > 0 ? words : null;
}

export function composerWords(): ComposerWords | null {
  return latest;
}
