/** Things a typed message can point at with @, beside bots and people: another chat, a document or artifact made in
 * this chat, or a file on the computer the bot runs on. */
export const MESSAGE_REFS_MAX = 5;

/** One reference as the composer sends it. `botId` on a document names the bot that keeps it (a room's member). */
export type MessageRefInput =
  | { kind: "thread"; threadId: string }
  | { kind: "document"; id: string; botId?: string }
  | { kind: "artifact"; id: string }
  | { kind: "file"; path: string };

/** A reference as the sent message keeps it: what the server found, and `label`, the name its @ token shows. */
export type MessageRef = MessageRefInput & { label: string };

export function isMessageRef(value: unknown): value is MessageRef {
  if (!value || typeof value !== "object") return false;
  const ref = value as Record<string, unknown>;
  if (typeof ref.label !== "string") return false;
  switch (ref.kind) {
    case "thread": return typeof ref.threadId === "string";
    case "document": return typeof ref.id === "string" && (ref.botId === undefined || typeof ref.botId === "string");
    case "artifact": return typeof ref.id === "string";
    case "file": return typeof ref.path === "string";
    default: return false;
  }
}

export function messageRefKey(ref: MessageRefInput): string {
  switch (ref.kind) {
    case "thread": return `thread:${ref.threadId}`;
    case "document": return `document:${ref.id}`;
    case "artifact": return `artifact:${ref.id}`;
    case "file": return `file:${ref.path}`;
    default: {
      const unreachable: never = ref;
      return unreachable;
    }
  }
}

/** The last part of a path, whichever separator it uses. */
export function fileRefLabel(path: string): string {
  return path.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || path;
}

/** One file the @ list offers: `path` is what a send carries back, `folder` where it sits, for the row's second line. */
export interface ReferenceFile {
  path: string;
  name: string;
  folder: string;
}
