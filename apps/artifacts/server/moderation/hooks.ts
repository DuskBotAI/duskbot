import type { LiveDocRepo } from "../live/types.ts";

/** The live documents' repo, telling `stored` the name of every document it stores; a throwing listener never fails a store. */
export function watchDocStores<R extends LiveDocRepo>(repo: R, stored: (name: string) => void): R {
  return { ...repo, async store(name, state) {
    await repo.store(name, state);
    try { stored(name); } catch { /* the automatic check never blocks saving a document */ }
  } };
}
