import { extname } from "node:path";
import type { ServerResponse } from "node:http";
import { stat } from "node:fs/promises";

import {
  applyCheckEdits,
  checkReviewOf,
  maskAccountNumbersInText,
  normalizeCheckEdits,
  validateCheck,
  type CheckFields,
} from "../../shared/check-extract.ts";
import type { Extractor } from "../extractor/index.ts";
import { FILE_MAX_BYTES } from "../attachments.ts";
import { botFileSource, PageBundleError, type BotFolders } from "../pages/bundle.ts";
import { openMessageFile, type OpenedMessageFile } from "../message-file.ts";
import { extractCheckFields } from "../check-extract/pipeline.ts";
import { appendCheckLedgerCsv, readCheckLedgerEntries } from "../check-extract/ledger.ts";
import { normalizeCheckImage } from "../check-extract/normalize-image.ts";
import {
  CheckExtractionStore,
  checkLocalOnlyFromEnv,
  privacyModeForProvider,
  type StoredCheckExtraction,
} from "../check-extract/store.ts";
import type { OutboundHold, OutboundHoldBot } from "../outbound-hold.ts";
import type { json as sendJson } from "../harness/http.ts";
import { PASS } from "./table.ts";
import { HELPER_TOOL_TIMEOUT_MS } from "./helper-tools.ts";

export const EXTRACT_CHECK_PATH = "/api/internal/helpers/extract_check";
export const CONFIRM_CHECK_PATH = "/api/internal/check/confirm";

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

export interface CheckExtractRouteDeps {
  extractor: Pick<Extractor, "extract"> & { provider?: () => string | undefined };
  hold: Pick<OutboundHold, "confirmCheck">;
  bot(id: string): OutboundHoldBot | undefined;
  store?: CheckExtractionStore;
  describeProvider?: () => string | undefined;
  localOnly?: () => boolean;
}

export interface CheckExtractContext {
  method: string;
  path: string;
  res: ServerResponse;
  json: typeof sendJson;
  botId: string;
  threadId: string;
  readBody: () => Promise<unknown>;
  folders: BotFolders;
  openAttachment?(path: string): Promise<OpenedMessageFile | null>;
  active?: () => boolean;
}

async function openRawImage(file: string, ctx: CheckExtractContext): Promise<
  | { ok: true; path: string; source: string; close: () => Promise<void> }
  | { ok: false; error: string }
> {
  let opened = await ctx.openAttachment?.(file) ?? null;
  let target = opened?.name ?? "";
  if (!opened) {
    try {
      target = await botFileSource(file, ctx.folders);
    } catch (error) {
      if (!(error instanceof PageBundleError)) throw error;
      return { ok: false, error: error.status === 403 ? "Only files in your working folder or attached to this conversation can be read." : `Nothing was found at ${file.slice(0, 200)}.` };
    }
  }
  if (!opened) {
    const info = await stat(target);
    if (!info.isFile()) return { ok: false, error: "file must be a file, not a folder." };
    if (info.size > FILE_MAX_BYTES) return { ok: false, error: "The file is over 25 MB. Make it smaller first." };
    const { roots, vmWorkspace } = await ctx.folders();
    opened = await openMessageFile(target, vmWorkspace ? [vmWorkspace, ...roots] : roots);
  }
  const extension = extname(target).toLowerCase();
  if (![".png", ".jpg", ".jpeg", ".webp", ".heic", ".heif"].includes(extension)) {
    await opened.handle.close();
    return { ok: false, error: "file must be a PNG, JPEG, WebP, or HEIC image of the check." };
  }
  return {
    ok: true,
    path: target,
    source: file,
    close: () => opened!.handle.close(),
  };
}

function chatPayload(
  value: Awaited<ReturnType<typeof extractCheckFields>>,
  stored: StoredCheckExtraction | null,
) {
  if (!value.ok) return value;
  const { safe_for_chat, review, ocr_sidecar, fields: _private, ...rest } = value.value;
  return {
    ok: true as const,
    value: {
      ...rest,
      extraction_id: stored?.id ?? rest.extraction_id,
      fields: safe_for_chat,
      review: {
        ...review,
        extraction_id: stored?.id ?? review.extraction_id,
        fields: safe_for_chat,
      },
      ocr_sidecar: ocr_sidecar.ran
        ? { ran: true as const, engine: ocr_sidecar.engine, text: maskAccountNumbersInText(ocr_sidecar.text).slice(0, 4_000) }
        : { ran: false as const, reason: ocr_sidecar.reason },
    },
  };
}

export function createCheckExtractRoutes(deps: CheckExtractRouteDeps) {
  const store = deps.store ?? new CheckExtractionStore();

  return async (ctx: CheckExtractContext): Promise<typeof PASS | void> => {
    if (ctx.method !== "POST" || (ctx.path !== EXTRACT_CHECK_PATH && ctx.path !== CONFIRM_CHECK_PATH)) return PASS;

    if (ctx.path === EXTRACT_CHECK_PATH) {
      const body = await ctx.readBody();
      if (!isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send a JSON object." });
      const file = text(body.file);
      if (!file) return void ctx.json(ctx.res, 400, { error: "file: path to a PNG, JPEG, WebP, or HEIC check image in your working folder or attached to this chat." });

      let existingEntries = [] as Awaited<ReturnType<typeof readCheckLedgerEntries>>;
      const ledger = text(body.ledger);
      if (ledger) {
        try {
          existingEntries = await readCheckLedgerEntries(await botFileSource(ledger, ctx.folders));
        } catch {
          existingEntries = [];
        }
      }

      const opened = await openRawImage(file, ctx);
      if (!opened.ok) return void ctx.json(ctx.res, 400, { error: opened.error });

      const abort = new AbortController();
      const disconnected = () => { if (!ctx.res.writableEnded) abort.abort(); };
      ctx.res.once("close", disconnected);
      let normalizedClose: (() => Promise<void>) | null = null;
      try {
        const normalized = await normalizeCheckImage(opened.path);
        if (!normalized.ok) return void ctx.json(ctx.res, 400, { error: normalized.error });
        normalizedClose = normalized.close;

        const provider = deps.describeProvider?.() ?? deps.extractor.provider?.();
        const extracted = await extractCheckFields(deps.extractor, {
          imagePath: normalized.path,
          sourceImage: opened.source,
          image: normalized.image,
          existingEntries,
          today: typeof body.today === "string" ? body.today : undefined,
          ocr: body.ocr === true ? true : body.ocr === false ? false : undefined,
          localOnly: deps.localOnly?.() ?? checkLocalOnlyFromEnv(),
          extractorProvider: provider,
        }, { timeoutMs: HELPER_TOOL_TIMEOUT_MS, signal: abort.signal });
        if (abort.signal.aborted) return;
        if (!extracted.ok) return void ctx.json(ctx.res, extracted.status, { error: extracted.error });

        const stored = store.put({
          botId: ctx.botId,
          threadId: ctx.threadId,
          fields: extracted.value.fields,
          confidence: extracted.value.confidence,
          source_image: extracted.value.source_image,
          ocr: extracted.value.ocr_sidecar,
          privacy: extracted.value.privacy,
          existingEntries,
        });
        extracted.value.extraction_id = stored.id;
        extracted.value.review = checkReviewOf(
          extracted.value.fields,
          extracted.value.confidence,
          extracted.value.flags,
          extracted.value.source_image,
          { extraction_id: stored.id, privacy: extracted.value.privacy },
        );

        const payload = chatPayload(extracted, stored);
        if (!payload.ok) return void ctx.json(ctx.res, payload.status, { error: payload.error });
        return void ctx.json(ctx.res, 200, {
          text: `${JSON.stringify({
            ok: payload.value.ok,
            extraction_id: payload.value.extraction_id,
            fields: payload.value.fields,
            confidence: payload.value.confidence,
            confidence_overall: payload.value.confidence_overall,
            flags: payload.value.flags,
            written_as_cents: payload.value.written_as_cents,
            source_image: payload.value.source_image,
            ocr_sidecar: payload.value.ocr_sidecar,
            privacy: payload.value.privacy,
          })}\nDo not write the ledger yet. Call confirm_check with extraction_id (and optional ledger). Validation is recomputed server-side — never pass or suppress flags.`,
        });
      } finally {
        ctx.res.removeListener("close", disconnected);
        await opened.close();
        if (normalizedClose) await normalizedClose();
      }
    }

    const bot = deps.bot(ctx.botId);
    if (!bot) return void ctx.json(ctx.res, 404, { error: "no such bot" });
    const body = await ctx.readBody().catch(() => null);
    if (!isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send {extraction_id, ledger?}." });

    // Caller-supplied fields/flags/confidence are ignored — opaque extraction_id is the authority.
    if (body.fields != null || body.flags != null || body.confidence != null || body.source_image != null || body.sourceImage != null) {
      return void ctx.json(ctx.res, 400, {
        error: "confirm_check only accepts extraction_id and optional ledger. Fields and flags are loaded from the server store and always recomputed.",
      });
    }

    const extractionId = text(body.extraction_id) ?? text(body.extractionId);
    if (!extractionId) return void ctx.json(ctx.res, 400, { error: "extraction_id: opaque id returned by extract_check." });

    const stored = store.peek({ id: extractionId, botId: ctx.botId, threadId: ctx.threadId });
    if (!stored) {
      return void ctx.json(ctx.res, 404, { error: "extraction_id not found, expired, or belongs to another chat. Run extract_check again." });
    }

    const ledger = text(body.ledger);
    let existingEntries = stored.existingEntries;
    if (ledger) {
      try {
        existingEntries = await readCheckLedgerEntries(await botFileSource(ledger, ctx.folders));
      } catch {
        /* keep stored */
      }
    }

    const recomputed = validateCheck(stored.fields, stored.confidence, {
      existingEntries,
      ocrText: stored.ocr.ran ? stored.ocr.text : undefined,
    });
    const review = checkReviewOf(stored.fields, stored.confidence, recomputed.flags, stored.source_image, {
      extraction_id: stored.id,
      privacy: stored.privacy,
    });

    const answer = await deps.hold.confirmCheck({
      bot,
      threadId: ctx.threadId,
      review,
      privateFields: stored.fields,
      active: ctx.active ?? (() => true),
    });
    if (!answer.ok) return void ctx.json(ctx.res, 409, { error: maskAccountNumbersInText(answer.text) });

    // Consume only after the person answers, so a declined card can be retried with the same id.
    store.take({ id: extractionId, botId: ctx.botId, threadId: ctx.threadId });

    const approvedFields: CheckFields = applyCheckEdits(stored.fields, answer.edits ? normalizeCheckEdits(answer.edits) : null);
    const recheck = validateCheck(approvedFields, stored.confidence, { existingEntries });
    let written: { path: string; created: boolean } | undefined;
    if (ledger && answer.approved) {
      try {
        const path = await botFileSource(ledger, ctx.folders);
        written = await appendCheckLedgerCsv(path, approvedFields, {
          source_image: stored.source_image,
          confidence: stored.confidence,
          flags: recheck.flags,
        });
      } catch (error) {
        if (error instanceof PageBundleError) {
          return void ctx.json(ctx.res, error.status === 403 ? 403 : 400, { error: "ledger must be a CSV path inside your working folder." });
        }
        throw error;
      }
    }

    return void ctx.json(ctx.res, 200, {
      text: maskAccountNumbersInText(JSON.stringify({
        approved: true,
        extraction_id: stored.id,
        fields: {
          ...approvedFields,
          account_number: undefined,
          account_number_masked: recheck.safe.account_number_masked,
          micr_line: recheck.safe.micr_line,
        },
        flags: recheck.flags,
        source_image: stored.source_image,
        privacy: stored.privacy,
        ledger: written ?? null,
        note: written
          ? `Appended one row to ${ledger}. For xlsx, load this CSV with data_load and data_export format xlsx; for Google Sheets, append the same columns via the connected Sheets toolkit.`
          : "Approved. Append with data_export / Sheets using CHECK_LEDGER_COLUMNS, or call confirm_check again with ledger set to a CSV path.",
      })),
    });
  };
}

export { CheckExtractionStore, checkLocalOnlyFromEnv, privacyModeForProvider };
