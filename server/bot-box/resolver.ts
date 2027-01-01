// Where /etc/resolv.conf really is. systemd-resolved, resolvconf and NetworkManager make it a link into /run, which a box
// has an empty one of, so the plan puts that one file back at the path the link leads to, and nothing beside it.
import { readlinkSync } from "node:fs";
import { posix } from "node:path";

export const RESOLV_CONF = "/etc/resolv.conf";
/** Folders every box has whole, so a file there needs no line of its own. */
const IN_EVERY_BOX = ["/etc/", "/usr/", "/opt/", "/var/lib/"];

/** The text of the link at `path`, or null when it is no link or not there. */
export type ReadLink = (path: string) => string | null;
const readLink: ReadLink = (path) => { try { return readlinkSync(path); } catch { return null; } };

/** The path outside a box's own folders the resolver's file is read from, or null when the box has it already. Links are
 * followed one at a time, folders on the way included (/var/run, /etc/resolvconf/run): inside the box each is followed
 * the same way. Read again for every box, since a network change may swap the link. */
export function resolverFile(link: ReadLink = readLink): string | null {
  let path = RESOLV_CONF;
  for (let hop = 0; hop < 40; hop += 1) {
    if (!IN_EVERY_BOX.some((root) => path.startsWith(root))) return path;
    const parts = path.split("/").slice(1);
    let next: string | null = null;
    for (let i = 1; i <= parts.length && next === null; i += 1) {
      const at = `/${parts.slice(0, i).join("/")}`, target = link(at);
      if (target !== null) next = posix.resolve(posix.dirname(at), target, ...parts.slice(i));
    }
    if (next === null) return null;
    path = next;
  }
  return null;
}
