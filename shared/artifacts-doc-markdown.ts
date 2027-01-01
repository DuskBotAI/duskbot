// Markdown in and out of doc artifacts. Bots write Markdown; the document itself is ProseMirror JSON on the schema in
// artifacts-doc-schema.ts. Callouts travel as GitHub alerts (`> [!NOTE]`).
import type { JSONContent } from "@tiptap/core";
import { MarkdownManager } from "@tiptap/markdown";
import { CALLOUT_TONES, cleanDoc, docExtensions, type CalloutTone } from "./artifacts-doc-schema.ts";

export const DOC_MARKDOWN_MAX_BYTES = 4 * 1024 * 1024;

let manager: MarkdownManager | null = null;
function markdown(): MarkdownManager {
  manager ??= new MarkdownManager({ extensions: docExtensions() });
  return manager;
}

const ALERT = /^\[!(note|tip|important|warning|caution)\](?:\s+|$)/i;
const CALLOUT_SENTINEL = "DUSKCALLOUT";

function mapContent(node: JSONContent, fn: (child: JSONContent) => JSONContent): JSONContent {
  return node.content ? { ...node, content: node.content.map(fn) } : node;
}

function alertToCallout(node: JSONContent): JSONContent {
  const first = node.content?.[0];
  const lead = first?.type === "paragraph" ? first.content?.[0] : undefined;
  const match = lead?.type === "text" && !lead.marks?.length ? ALERT.exec(lead.text ?? "") : null;
  if (!match || !first || !lead) return node;
  const rest = (lead.text ?? "").slice(match[0].length);
  const paragraph: JSONContent = { ...first, content: [...(rest ? [{ ...lead, text: rest }] : []), ...(first.content ?? []).slice(1)] };
  const content = [...(paragraph.content?.length ? [paragraph] : []), ...(node.content ?? []).slice(1)];
  return { type: "callout", attrs: { tone: match[1].toLowerCase() as CalloutTone }, content: content.length ? content : [{ type: "paragraph" }] };
}

function fromMarkdownTree(node: JSONContent, inCode = false): JSONContent {
  if (node.type === "text" && !inCode && node.text?.includes("\n")) return { ...node, text: node.text.replace(/[ \t]*\n[ \t]*/g, " ") };
  const mapped = mapContent(node, (child) => fromMarkdownTree(child, inCode || node.type === "codeBlock"));
  return mapped.type === "blockquote" ? alertToCallout(mapped) : mapped;
}

function toMarkdownTree(node: JSONContent): JSONContent {
  const mapped = mapContent(node, toMarkdownTree);
  if (mapped.type !== "callout") return mapped;
  const tone = (CALLOUT_TONES as readonly string[]).includes(mapped.attrs?.tone) ? mapped.attrs?.tone : "note";
  return { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: CALLOUT_SENTINEL + tone }] }, ...(mapped.content ?? [])] };
}

/** Markdown (CommonMark plus GFM tables, task lists and strikethrough, and `==highlight==`) to a clean document. */
export function markdownToDoc(md: string): JSONContent {
  if (new TextEncoder().encode(md).byteLength > DOC_MARKDOWN_MAX_BYTES) throw new Error("markdown too large");
  const parsed = md.trim() ? (markdown().parse(md) as JSONContent) : { type: "doc", content: [] };
  return cleanDoc(fromMarkdownTree(parsed));
}

const FENCE = /^[ \t>]*(`{3,}|~{3,})/;

/** One blank line between blocks, while the lines of a fenced code block stay exactly as written. */
function collapseBlankLines(md: string): string {
  const out: string[] = [];
  let open: string | null = null;
  for (const line of md.split("\n")) {
    const fence = FENCE.exec(line)?.[1];
    if (open === null && fence) open = fence;
    else if (open !== null && fence && fence[0] === open[0] && fence.length >= open.length && !line.slice(line.indexOf(fence) + fence.length).trim()) open = null;
    else if (open === null && !line.trim() && out.length && !out[out.length - 1].trim()) continue;
    out.push(line);
  }
  return out.join("\n");
}

export function docToMarkdown(doc: JSONContent): string {
  const out = markdown().serialize(toMarkdownTree(doc))
    .replace(new RegExp(`${CALLOUT_SENTINEL}(${CALLOUT_TONES.join("|")})`, "g"), (_, tone: string) => `[!${tone.toUpperCase()}]`);
  return collapseBlankLines(out).trim().concat("\n");
}

/** The visible text of a document, blocks separated by newlines. */
export function docText(doc: JSONContent): string {
  const lines: string[] = [];
  const walk = (node: JSONContent, line: string[]): void => {
    if (node.type === "text") line.push(node.text ?? "");
    else if (node.type === "hardBreak") line.push("\n");
    else if (node.content?.some((c) => c.type === "text" || c.type === "hardBreak")) {
      const own: string[] = [];
      for (const child of node.content) walk(child, own);
      lines.push(own.join(""));
    } else for (const child of node.content ?? []) walk(child, line);
  };
  walk(doc, []);
  return lines.filter((l) => l.trim()).join("\n");
}

export function wordCount(text: string): number {
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
}

/** The first non-empty lines of a document, for a card peek. */
export function docPeek(doc: JSONContent, lines = 4, max = 160): string[] {
  return docText(doc)
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, lines)
    .map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l));
}
