// The one Tiptap schema for doc artifacts. The browser editor and the artifacts service both build from this list,
// so a document written by a bot on the server always opens in the editor and the reverse.
import { getSchema, mergeAttributes, Node, type AnyExtension, type JSONContent } from "@tiptap/core";
import CodeBlock from "@tiptap/extension-code-block";
import Highlight from "@tiptap/extension-highlight";
import Image from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import StarterKit from "@tiptap/starter-kit";
import type { Schema } from "@tiptap/pm/model";

/** The Yjs XmlFragment that holds the live document. */
export const DOC_FRAGMENT = "default";

/** The live document of a doc artifact, and the presence room of any artifact, as named on the live socket. */
export function liveDocName(kind: "doc" | "room", artifactId: string): string {
  return `${kind}:${artifactId}`;
}

export const DOC_IMAGE_MAX_BYTES = 1024 * 1024;
export const CALLOUT_TONES = ["note", "tip", "important", "warning", "caution"] as const;
export type CalloutTone = (typeof CALLOUT_TONES)[number];

const LINK_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);
const IMAGE_DATA = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]*$/;

/** http, https and mailto links only, so a stored document can never carry a script URL. */
export function isSafeLink(href: unknown): href is string {
  if (typeof href !== "string" || href.length > 2048) return false;
  try {
    return LINK_PROTOCOLS.has(new URL(href).protocol);
  } catch {
    return false;
  }
}

/** Inline images are base64 PNG, JPEG, GIF or WebP of at most DOC_IMAGE_MAX_BYTES, or an https URL. */
export function isSafeImageSrc(src: unknown): src is string {
  if (typeof src !== "string") return false;
  if (src.startsWith("data:")) return IMAGE_DATA.test(src) && Math.floor((src.length - src.indexOf(",") - 1) * 0.75) <= DOC_IMAGE_MAX_BYTES;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && src.length <= 2048;
  } catch {
    return false;
  }
}

export const Callout = Node.create<{ HTMLAttributes: Record<string, unknown> }>({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addOptions() {
    return { HTMLAttributes: {} };
  },
  addAttributes() {
    return {
      tone: {
        default: "note" satisfies CalloutTone,
        parseHTML: (el) => {
          const tone = el.getAttribute("data-callout");
          return (CALLOUT_TONES as readonly string[]).includes(tone ?? "") ? tone : "note";
        },
        renderHTML: (attrs) => ({ "data-callout": attrs.tone }),
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-callout]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), 0];
  },
});

/** A fence longer than any run of backticks in the code, so a fence inside the code never ends the block. */
export function codeFence(code: string): string {
  const longest = Math.max(0, ...(code.match(/`+/g) ?? []).map((run) => run.length));
  return "`".repeat(Math.max(3, longest + 1));
}

const FencedCodeBlock = CodeBlock.extend({
  renderMarkdown: (node, h) => {
    const language = node.attrs?.language || "";
    const code = node.content ? h.renderChildren(node.content) : "";
    const fence = codeFence(code);
    return `${fence}${language}\n${code}\n${fence}`;
  },
});

/** The content extensions: everything that shapes the schema. The editor adds collaboration, carets and placeholder. */
export function docExtensions(): AnyExtension[] {
  return [
    StarterKit.configure({
      undoRedo: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        protocols: ["http", "https", "mailto"],
        isAllowedUri: (url) => isSafeLink(url) || isSafeLink(`https://${url}`),
      },
      heading: { levels: [1, 2, 3] },
      codeBlock: false,
    }),
    FencedCodeBlock,
    TaskList,
    TaskItem.configure({ nested: true }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ allowBase64: true, inline: false }),
    Highlight,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Callout,
  ];
}

let schema: Schema | null = null;
export function docSchema(): Schema {
  schema ??= getSchema(docExtensions());
  return schema;
}

export const EMPTY_DOC: JSONContent = { type: "doc", content: [{ type: "paragraph" }] };

/**
 * A document from outside (a bot, an import, a restore) made safe and valid: unknown nodes and marks are refused by
 * the schema, links outside http, https and mailto lose their link mark, unsafe images are dropped. Throws when the
 * JSON is not a valid document.
 */
export function cleanDoc(input: unknown): JSONContent {
  const walk = (node: JSONContent): JSONContent => {
    if (node.type === "image" && !isSafeImageSrc(node.attrs?.src)) return { type: "paragraph" };
    const out: JSONContent = { ...node };
    if (node.marks) out.marks = node.marks.filter((m) => m.type !== "link" || isSafeLink(m.attrs?.href));
    if (node.content) out.content = node.content.map(walk);
    return out;
  };
  if (!input || typeof input !== "object" || (input as JSONContent).type !== "doc") throw new Error("not a document");
  const cleaned = walk(input as JSONContent);
  if (!cleaned.content?.length) cleaned.content = [{ type: "paragraph" }];
  const node = docSchema().nodeFromJSON(cleaned);
  node.check();
  return node.toJSON() as JSONContent;
}
