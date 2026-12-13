import {
  PACKAGE_FORMAT,
  PACKAGE_MAX_PRESETS,
  PACKAGE_VERSION,
  parsePackageDocument,
  redactPackageSecrets,
  type PackageDocument,
  type PackagePreset,
} from "./package-format";

export type MigrationSource = "chatgpt" | "claude" | "paste";

export interface MigrationMemoryNote {
  path: string;
  title: string;
  content: string;
  messageCount: number;
  updatedAt?: string;
}

export interface DetectedConnectedApp {
  id: string;
  label: string;
  reason: string;
  authKind: "oauth" | "api-key" | "connector";
}

export interface MigrationPreview {
  source: MigrationSource;
  sourceLabel: string;
  memoryNotes: MigrationMemoryNote[];
  presets: PackagePreset[];
  packageDocument: PackageDocument | null;
  detectedApps: DetectedConnectedApp[];
  redactedSecrets: number;
  warnings: string[];
}

const MAX_NOTES = 25;
const MAX_NOTE_CHARS = 12_000;
const MAX_ZIP_ENTRIES = 256;
const MAX_ZIP_ENTRY_BYTES = 20 * 1024 * 1024;
const MAX_ZIP_TOTAL_BYTES = 50 * 1024 * 1024;

const SECRET_PATTERNS: readonly RegExp[] = [
  /\bsk-(?:proj-|ant-|or-)?[A-Za-z0-9_-]{16,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{20,}\b/gi,
];

function scrubSecrets(text: string): { text: string; count: number } {
  let count = 0;
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, () => {
      count += 1;
      return "[REDACTED]";
    });
  }
  return { text: out, count };
}

function slugify(value: string, fallback: string, maxLen = 40): string {
  const cleaned = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLen)
    .replace(/-+$/g, "");
  return cleaned || fallback;
}

function oneLine(value: string, maxLen: number): string {
  return value.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

function isoDate(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    const ms = value > 1e12 ? value : value * 1000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (typeof value === "string" && value.trim()) {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return new Date(parsed).toISOString().slice(0, 10);
  }
  return undefined;
}

interface AppSignature {
  id: string;
  label: string;
  authKind: "oauth" | "api-key" | "connector";
  pattern: RegExp;
}

const APP_SIGNATURES: readonly AppSignature[] = [
  { id: "gmail", label: "Gmail", authKind: "oauth", pattern: /\b(gmail|google\s+mail)\b/i },
  { id: "google-calendar", label: "Google Calendar", authKind: "oauth", pattern: /\b(google\s+calendar|gcal)\b/i },
  { id: "google-drive", label: "Google Drive", authKind: "oauth", pattern: /\b(google\s+drive|google\s+docs|google\s+sheets)\b/i },
  { id: "slack", label: "Slack", authKind: "oauth", pattern: /\bslack\b/i },
  { id: "github", label: "GitHub", authKind: "oauth", pattern: /\bgithub\b/i },
  { id: "notion", label: "Notion", authKind: "oauth", pattern: /\bnotion\b/i },
  { id: "linear", label: "Linear", authKind: "api-key", pattern: /\blinear\b/i },
  { id: "jira", label: "Jira", authKind: "api-key", pattern: /\bjira\b/i },
  { id: "figma", label: "Figma", authKind: "oauth", pattern: /\bfigma\b/i },
  { id: "zapier", label: "Zapier", authKind: "connector", pattern: /\bzapier\b/i },
];

function detectConnectedApps(texts: readonly string[]): DetectedConnectedApp[] {
  const combined = texts.join("\n").slice(0, 500_000);
  const found: DetectedConnectedApp[] = [];
  for (const sig of APP_SIGNATURES) {
    if (sig.pattern.test(combined)) {
      found.push({
        id: sig.id,
        label: sig.label,
        authKind: sig.authKind,
        reason: `Mentioned in imported history or instructions — reconnect directly in Silas (never imported from other vaults).`,
      });
    }
  }
  return found;
}

function isZipBytes(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05);
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== "function") {
    throw new Error("ZIP decompression is unavailable in this runtime. Unzip the export and select the JSON files instead.");
  }
  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const writeDone = writer.write(copy).then(() => writer.close());
  const reader = stream.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_ZIP_ENTRY_BYTES) {
        await reader.cancel();
        throw new Error("ZIP entry exceeds size limit.");
      }
      chunks.push(value);
    }
    await writeDone;
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Extracts text/JSON files from a standard PKZIP archive using the central directory (supports stored & deflate-raw). */
export async function extractZipEntries(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const minOffset = Math.max(0, bytes.length - 65_557);
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error("Not a valid ZIP archive.");

  const entryCount = view.getUint16(eocd + 10, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const files = new Map<string, Uint8Array>();

  let pos = cdOffset;
  let totalBytes = 0;
  const limit = Math.min(entryCount, MAX_ZIP_ENTRIES);
  for (let i = 0; i < limit; i += 1) {
    if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) break;
    const method = view.getUint16(pos + 10, true);
    const compSize = view.getUint32(pos + 20, true);
    const uncompSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);
    const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    const base = name.split("/").pop()?.toLowerCase() ?? "";
    if (!base || name.endsWith("/") || (!base.endsWith(".json") && !base.endsWith(".md") && !base.endsWith(".txt"))) {
      continue;
    }
    if (uncompSize > MAX_ZIP_ENTRY_BYTES || totalBytes + uncompSize > MAX_ZIP_TOTAL_BYTES) continue;
    if (localHeaderOffset + 30 > bytes.length || view.getUint32(localHeaderOffset, true) !== 0x04034b50) continue;

    const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const raw = bytes.subarray(dataStart, dataStart + compSize);
    if (method === 0) {
      files.set(base, raw);
      totalBytes += raw.byteLength;
    } else if (method === 8) {
      const inflated = await inflateRaw(raw);
      files.set(base, inflated);
      totalBytes += inflated.byteLength;
    }
  }
  return files;
}

function buildPresetPackage(source: MigrationSource, presets: PackagePreset[]): { document: PackageDocument | null; redacted: number; warnings: string[] } {
  if (presets.length === 0) return { document: null, redacted: 0, warnings: [] };
  const usedKeys = new Set<string>();
  const deduped = presets.slice(0, PACKAGE_MAX_PRESETS).map((preset) => {
    let candidate = preset.key;
    let suffix = 2;
    while (usedKeys.has(candidate)) {
      const tail = `-${suffix}`;
      candidate = `${preset.key.slice(0, Math.max(1, 48 - tail.length))}${tail}`;
      suffix += 1;
    }
    usedKeys.add(candidate);
    return candidate === preset.key ? preset : { ...preset, key: candidate };
  });
  const trimmed = deduped;
  const warnings: string[] = [];
  if (presets.length > PACKAGE_MAX_PRESETS) {
    warnings.push(`Keeping the first ${PACKAGE_MAX_PRESETS} presets (package limit).`);
  }
  const raw = {
    format: PACKAGE_FORMAT,
    version: PACKAGE_VERSION,
    package: {
      id: `silas-import-${source}`,
      release: "1.0.0",
      name: source === "chatgpt" ? "ChatGPT Import" : source === "claude" ? "Claude Import" : "Imported Presets",
      tagline: `Imported custom instructions and personas from ${source}.`,
      summary: `Custom instructions and personas migrated from ${source} into Silas.`,
      category: "Personal",
      author: { name: "Imported by you" },
      license: "MIT",
      outcomes: [`Bring ${source} custom instructions and personas into Silas.`],
      setupMinutes: 1,
      requirements: { apps: [], capabilities: [] },
      agents: [],
      presets: trimmed,
    },
  };
  const parsed = parsePackageDocument(raw, { trust: "file" });
  const { document, redacted } = redactPackageSecrets(parsed);
  return { document, redacted: redacted.length, warnings };
}

interface ChatGptNode {
  id?: string;
  parent?: string | null;
  children?: string[];
  message?: {
    author?: { role?: string };
    create_time?: number | null;
    content?: { content_type?: string; parts?: unknown[]; text?: string };
  } | null;
}

interface ChatGptConversation {
  id?: string;
  title?: string;
  create_time?: number;
  update_time?: number;
  mapping?: Record<string, ChatGptNode>;
}

function extractChatGptMessages(conv: ChatGptConversation): Array<{ role: string; text: string }> {
  const mapping = conv.mapping;
  if (!mapping || typeof mapping !== "object") return [];
  const nodes = Object.values(mapping);
  const withTime = nodes
    .map((node, index) => {
      const msg = node?.message;
      const role = msg?.author?.role ?? "";
      if (role !== "user" && role !== "assistant") return null;
      const parts = Array.isArray(msg?.content?.parts)
        ? msg.content.parts.filter((p): p is string => typeof p === "string").join("\n").trim()
        : typeof msg?.content?.text === "string"
          ? msg.content.text.trim()
          : "";
      if (!parts) return null;
      return { role, text: parts, time: msg?.create_time ?? index };
    })
    .filter((item): item is { role: string; text: string; time: number } => item !== null)
    .sort((a, b) => a.time - b.time);
  return withTime.map(({ role, text }) => ({ role, text }));
}

function formatConversationNote(
  prefix: string,
  index: number,
  title: string,
  messages: Array<{ role: string; text: string }>,
  updatedAt?: string,
): { note: MigrationMemoryNote; redacted: number } {
  const cleanTitle = oneLine(title || `Conversation ${index + 1}`, 80);
  const slug = slugify(cleanTitle, `chat-${index + 1}`, 36);
  const lines = [`# ${cleanTitle}`, ...(updatedAt ? [`_Imported ${updatedAt}_`, ""] : [""])];
  for (const msg of messages.slice(0, 40)) {
    const speaker = msg.role === "user" || msg.role === "human" ? "You" : "Assistant";
    lines.push(`**${speaker}:** ${msg.text.trim().slice(0, 1200)}`, "");
  }
  const raw = lines.join("\n").slice(0, MAX_NOTE_CHARS);
  const scrubbed = scrubSecrets(raw);
  return {
    note: {
      path: `memory/import-${prefix}-${slug}.md`,
      title: cleanTitle,
      content: scrubbed.text,
      messageCount: messages.length,
      updatedAt,
    },
    redacted: scrubbed.count,
  };
}

function makePreset(key: string, name: string, instructions: string, description?: string): { preset: PackagePreset; redacted: number } {
  const scrubbedInstructions = scrubSecrets(instructions.trim().slice(0, 3800));
  const scrubbedDesc = scrubSecrets((description ?? "").trim().slice(0, 280));
  const cleanName = oneLine(name, 90) || "Imported Persona";
  const preset: PackagePreset = {
    key: slugify(key || cleanName, "imported-preset", 48),
    name: cleanName,
    ...(scrubbedDesc.text ? { description: scrubbedDesc.text } : {}),
    bot: {
      name: cleanName,
      description: scrubbedInstructions.text,
      soul: scrubbedInstructions.text,
    },
  };
  return { preset, redacted: scrubbedInstructions.count + scrubbedDesc.count };
}

function decodeJson(bytes: Uint8Array): unknown {
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function parseChatGptExport(input: Uint8Array | string | Record<string, unknown>): Promise<MigrationPreview> {
  const files = new Map<string, unknown>();
  if (input instanceof Uint8Array && isZipBytes(input)) {
    const entries = await extractZipEntries(input);
    for (const [name, data] of entries) {
      if (name.endsWith(".json")) {
        try { files.set(name, decodeJson(data)); } catch { /* skip malformed auxiliary json */ }
      }
    }
  } else {
    const parsed = input instanceof Uint8Array
      ? decodeJson(input)
      : typeof input === "string"
        ? JSON.parse(input)
        : input;
    if (Array.isArray(parsed)) {
      files.set("conversations.json", parsed);
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.conversations)) files.set("conversations.json", obj.conversations);
      if (obj.mapping && typeof obj.mapping === "object") files.set("conversations.json", [obj]);
      if (obj.custom_instructions || obj.about_user_message || obj.about_model_message) files.set("custom_instructions.json", obj);
      if (Array.isArray(obj.gpts)) files.set("gpts.json", obj.gpts);
      if (Array.isArray(obj.memories)) files.set("memories.json", obj.memories);
    }
  }

  const notes: MigrationMemoryNote[] = [];
  const presets: PackagePreset[] = [];
  const rawTexts: string[] = [];
  let redactedSecrets = 0;

  const conversations = Array.isArray(files.get("conversations.json"))
    ? (files.get("conversations.json") as ChatGptConversation[])
    : [];
  const sorted = [...conversations].sort((a, b) => (b.update_time ?? b.create_time ?? 0) - (a.update_time ?? a.create_time ?? 0));
  for (let i = 0; i < Math.min(sorted.length, MAX_NOTES); i += 1) {
    const conv = sorted[i]!;
    const messages = extractChatGptMessages(conv);
    if (messages.length === 0) continue;
    const { note, redacted } = formatConversationNote("chatgpt", i, conv.title ?? `ChatGPT chat ${i + 1}`, messages, isoDate(conv.update_time ?? conv.create_time));
    notes.push(note);
    rawTexts.push(note.content);
    redactedSecrets += redacted;
  }

  const memories = files.get("memories.json");
  if (Array.isArray(memories) && memories.length > 0) {
    const lines = memories
      .map((item) => (typeof item === "string" ? item : typeof (item as { content?: unknown })?.content === "string" ? (item as { content: string }).content : ""))
      .filter(Boolean)
      .map((line) => `- ${line.trim()}`);
    if (lines.length > 0) {
      const scrubbed = scrubSecrets(`# ChatGPT Memories\n\n${lines.join("\n")}`.slice(0, MAX_NOTE_CHARS));
      notes.unshift({ path: "memory/import-chatgpt-memories.md", title: "ChatGPT Memories", content: scrubbed.text, messageCount: lines.length });
      rawTexts.push(scrubbed.text);
      redactedSecrets += scrubbed.count;
    }
  }

  const ci = (files.get("custom_instructions.json") ?? files.get("user.json")) as Record<string, unknown> | undefined;
  if (ci && typeof ci === "object") {
    const inner = (ci.custom_instructions && typeof ci.custom_instructions === "object"
      ? (ci.custom_instructions as Record<string, unknown>)
      : ci);
    const aboutUser = typeof inner.about_user_message === "string" ? inner.about_user_message.trim() : "";
    const aboutModel = typeof inner.about_model_message === "string" ? inner.about_model_message.trim() : "";
    if (aboutUser || aboutModel) {
      const combined = [aboutUser && `About me:\n${aboutUser}`, aboutModel && `How to respond:\n${aboutModel}`].filter(Boolean).join("\n\n");
      const { preset, redacted } = makePreset("chatgpt-custom-instructions", "ChatGPT Custom Instructions", combined, "Imported from ChatGPT custom instructions");
      presets.push(preset);
      rawTexts.push(combined);
      redactedSecrets += redacted;
    }
  }

  const gpts = files.get("gpts.json");
  if (Array.isArray(gpts)) {
    for (let i = 0; i < gpts.length; i += 1) {
      const gpt = gpts[i] as Record<string, unknown> | undefined;
      if (!gpt || typeof gpt !== "object") continue;
      const name = typeof gpt.name === "string" ? gpt.name : `Custom GPT ${i + 1}`;
      const instructions = typeof gpt.instructions === "string" ? gpt.instructions : typeof gpt.prompt === "string" ? gpt.prompt : "";
      if (!instructions.trim()) continue;
      const desc = typeof gpt.description === "string" ? gpt.description : undefined;
      const { preset, redacted } = makePreset(`gpt-${name}`, name, instructions, desc);
      presets.push(preset);
      rawTexts.push(instructions);
      redactedSecrets += redacted;
    }
  }

  const pkg = buildPresetPackage("chatgpt", presets);
  return {
    source: "chatgpt",
    sourceLabel: "ChatGPT",
    memoryNotes: notes,
    presets: pkg.document?.package.presets ?? [],
    packageDocument: pkg.document,
    detectedApps: detectConnectedApps(rawTexts),
    redactedSecrets: redactedSecrets + pkg.redacted,
    warnings: pkg.warnings,
  };
}

interface ClaudeConversation {
  uuid?: string;
  name?: string;
  created_at?: string;
  updated_at?: string;
  chat_messages?: Array<{ sender?: string; text?: string; content?: Array<{ type?: string; text?: string }> }>;
}

interface ClaudeProject {
  uuid?: string;
  name?: string;
  description?: string;
  prompt_template?: string;
}

export async function parseClaudeExport(input: Uint8Array | string | Record<string, unknown>): Promise<MigrationPreview> {
  const files = new Map<string, unknown>();
  if (input instanceof Uint8Array && isZipBytes(input)) {
    const entries = await extractZipEntries(input);
    for (const [name, data] of entries) {
      if (name.endsWith(".json")) {
        try { files.set(name, decodeJson(data)); } catch { /* skip malformed auxiliary json */ }
      }
    }
  } else {
    const parsed = input instanceof Uint8Array
      ? decodeJson(input)
      : typeof input === "string"
        ? JSON.parse(input)
        : input;
    if (Array.isArray(parsed)) {
      const first = parsed[0] as Record<string, unknown> | undefined;
      if (first && "prompt_template" in first) files.set("projects.json", parsed);
      else files.set("conversations.json", parsed);
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj.conversations)) files.set("conversations.json", obj.conversations);
      if (Array.isArray(obj.chat_messages)) files.set("conversations.json", [obj]);
      if (Array.isArray(obj.projects)) files.set("projects.json", obj.projects);
      if (Array.isArray(obj.memories)) files.set("memories.json", obj.memories);
    }
  }

  const notes: MigrationMemoryNote[] = [];
  const presets: PackagePreset[] = [];
  const rawTexts: string[] = [];
  let redactedSecrets = 0;

  const conversations = Array.isArray(files.get("conversations.json"))
    ? (files.get("conversations.json") as ClaudeConversation[])
    : [];
  const sorted = [...conversations].sort((a, b) => (Date.parse(b.updated_at ?? b.created_at ?? "") || 0) - (Date.parse(a.updated_at ?? a.created_at ?? "") || 0));
  for (let i = 0; i < Math.min(sorted.length, MAX_NOTES); i += 1) {
    const conv = sorted[i]!;
    const messages = (conv.chat_messages ?? [])
      .map((msg) => {
        const text = typeof msg.text === "string" && msg.text.trim()
          ? msg.text.trim()
          : Array.isArray(msg.content)
            ? msg.content.map((c) => (typeof c.text === "string" ? c.text : "")).filter(Boolean).join("\n").trim()
            : "";
        return text ? { role: msg.sender === "human" ? "user" : "assistant", text } : null;
      })
      .filter((item): item is { role: string; text: string } => item !== null);
    if (messages.length === 0) continue;
    const { note, redacted } = formatConversationNote("claude", i, conv.name ?? `Claude chat ${i + 1}`, messages, isoDate(conv.updated_at ?? conv.created_at));
    notes.push(note);
    rawTexts.push(note.content);
    redactedSecrets += redacted;
  }

  const projects = files.get("projects.json");
  if (Array.isArray(projects)) {
    for (let i = 0; i < projects.length; i += 1) {
      const project = projects[i] as ClaudeProject | undefined;
      if (!project || typeof project !== "object") continue;
      const instructions = typeof project.prompt_template === "string" ? project.prompt_template.trim() : "";
      if (!instructions) continue;
      const name = typeof project.name === "string" && project.name.trim() ? project.name.trim() : `Claude Project ${i + 1}`;
      const { preset, redacted } = makePreset(`claude-${name}`, name, instructions, project.description);
      presets.push(preset);
      rawTexts.push(instructions);
      redactedSecrets += redacted;
    }
  }

  const memories = files.get("memories.json");
  if (Array.isArray(memories) && memories.length > 0) {
    const lines = memories
      .map((item) => (typeof item === "string" ? item : typeof (item as { memory?: unknown })?.memory === "string" ? (item as { memory: string }).memory : ""))
      .filter(Boolean)
      .map((line) => `- ${line.trim()}`);
    if (lines.length > 0) {
      const scrubbed = scrubSecrets(`# Claude Memories\n\n${lines.join("\n")}`.slice(0, MAX_NOTE_CHARS));
      notes.unshift({ path: "memory/import-claude-memories.md", title: "Claude Memories", content: scrubbed.text, messageCount: lines.length });
      rawTexts.push(scrubbed.text);
      redactedSecrets += scrubbed.count;
    }
  }

  const pkg = buildPresetPackage("claude", presets);
  return {
    source: "claude",
    sourceLabel: "Claude",
    memoryNotes: notes,
    presets: pkg.document?.package.presets ?? [],
    packageDocument: pkg.document,
    detectedApps: detectConnectedApps(rawTexts),
    redactedSecrets: redactedSecrets + pkg.redacted,
    warnings: pkg.warnings,
  };
}

export async function parseManualPaste(rawText: string): Promise<MigrationPreview> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { source: "paste", sourceLabel: "Manual paste", memoryNotes: [], presets: [], packageDocument: null, detectedApps: [], redactedSecrets: 0, warnings: [] };
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const asString = JSON.stringify(parsed);
      if (asString.includes("\"chat_messages\"") || asString.includes("\"prompt_template\"")) {
        return await parseClaudeExport(parsed as Record<string, unknown>);
      }
      if (asString.includes("\"mapping\"") || asString.includes("\"about_user_message\"") || asString.includes("\"gpts\"")) {
        return await parseChatGptExport(parsed as Record<string, unknown>);
      }
    } catch {
      // fall through to plain text / markdown import
    }
  }

  const scrubbed = scrubSecrets(trimmed.slice(0, MAX_NOTE_CHARS));
  const headingMatch = scrubbed.text.match(/^#\s+(.+)$/m);
  const title = oneLine(headingMatch?.[1] ?? "Imported Notes", 80);
  const notes: MigrationMemoryNote[] = [{
    path: `memory/import-paste-${slugify(title, "notes", 32)}.md`,
    title,
    content: headingMatch ? scrubbed.text : `# ${title}\n\n${scrubbed.text}`,
    messageCount: scrubbed.text.split(/\n+/).filter(Boolean).length,
  }];
  const presets: PackagePreset[] = [];
  if (/\b(custom instructions?|system prompt|always respond|persona|role:)\b/i.test(scrubbed.text)) {
    const { preset } = makePreset("pasted-instructions", `${title} Preset`, scrubbed.text, "Imported from pasted instructions");
    presets.push(preset);
  }
  const pkg = buildPresetPackage("paste", presets);
  return {
    source: "paste",
    sourceLabel: "Manual paste",
    memoryNotes: notes,
    presets: pkg.document?.package.presets ?? [],
    packageDocument: pkg.document,
    detectedApps: detectConnectedApps([scrubbed.text]),
    redactedSecrets: scrubbed.count + pkg.redacted,
    warnings: pkg.warnings,
  };
}
