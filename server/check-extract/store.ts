import { randomUUID } from "node:crypto";
import type {
  CheckFieldConfidence,
  CheckFields,
  CheckLedgerEntry,
  CheckPrivacyMode,
  CheckReview,
} from "../../shared/check-extract.ts";

export type StoredOcr =
  | { ran: true; engine: string; text: string }
  | { ran: false; reason: string };

export interface StoredCheckExtraction {
  id: string;
  botId: string;
  threadId: string;
  expiresAt: number;
  fields: CheckFields;
  confidence: CheckFieldConfidence;
  source_image: string;
  ocr: StoredOcr;
  privacy: NonNullable<CheckReview["privacy"]>;
  existingEntries: CheckLedgerEntry[];
}

const DEFAULT_TTL_MS = 30 * 60_000;

export class CheckExtractionStore {
  private readonly entries = new Map<string, StoredCheckExtraction>();
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: { ttlMs?: number; now?: () => number } = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.now = options.now ?? Date.now;
  }

  put(input: {
    botId: string;
    threadId: string;
    fields: CheckFields;
    confidence: CheckFieldConfidence;
    source_image: string;
    ocr: StoredOcr;
    privacy: NonNullable<CheckReview["privacy"]>;
    existingEntries?: CheckLedgerEntry[];
  }): StoredCheckExtraction {
    this.sweep();
    const id = randomUUID();
    const row: StoredCheckExtraction = {
      id,
      botId: input.botId,
      threadId: input.threadId,
      expiresAt: this.now() + this.ttlMs,
      fields: input.fields,
      confidence: input.confidence,
      source_image: input.source_image,
      ocr: input.ocr,
      privacy: input.privacy,
      existingEntries: input.existingEntries ?? [],
    };
    this.entries.set(id, row);
    return row;
  }

  /** Load by opaque id; must match bot + thread and not be expired. */
  take(input: { id: string; botId: string; threadId: string; consume?: boolean }): StoredCheckExtraction | null {
    this.sweep();
    const row = this.entries.get(input.id);
    if (!row) return null;
    if (row.botId !== input.botId || row.threadId !== input.threadId) return null;
    if (row.expiresAt <= this.now()) {
      this.entries.delete(input.id);
      return null;
    }
    if (input.consume !== false) this.entries.delete(input.id);
    return row;
  }

  peek(input: { id: string; botId: string; threadId: string }): StoredCheckExtraction | null {
    return this.take({ ...input, consume: false });
  }

  private sweep(): void {
    const now = this.now();
    for (const [id, row] of this.entries) {
      if (row.expiresAt <= now) this.entries.delete(id);
    }
  }
}

export function checkLocalOnlyFromEnv(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = (env.DUSK_CHECK_LOCAL_ONLY ?? "").trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}

export function privacyModeForProvider(provider: string | undefined, localOnly: boolean): CheckPrivacyMode {
  if (localOnly) return "local";
  if (!provider) return "cloud";
  if (provider === "gateway") return "local";
  return "cloud";
}
