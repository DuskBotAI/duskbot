import { basename, extname, join } from "node:path";
import type { ServerResponse } from "node:http";
import { mkdir, stat } from "node:fs/promises";

import {
  applyCheckEdits,
  checkReviewOf,
  maskAccountNumbersInText,
  normalizeCheckEdits,
  parseCheckFields,
  parseConfidence,
  validateCheck,
  type CheckFieldConfidence,
  type CheckFields,
} from "../../shared/check-extract.ts";
import { pageStatementLines } from "../../shared/bank-statement.ts";
import type { ExtractImage } from "../extractor/types.ts";
import type { Extractor } from "../extractor/index.ts";
import { EXTRACT_LIMITS } from "../extractor/contract.ts";
import { FILE_MAX_BYTES } from "../attachments.ts";
import { botFileSource, PageBundleError, type BotFolders } from "../pages/bundle.ts";
import { openMessageFile, type OpenedMessageFile } from "../message-file.ts";
import { extractCheckFields } from "../check-extract/pipeline.ts";
import { appendCheckLedgerCsv, readCheckNumbersFromCsv } from "../check-extract/ledger.ts";
import { ingestBankStatement } from "../bank-statement/pipeline.ts";
import { getStatement } from "../bank-statement/store.ts";
import type { OutboundHold, OutboundHoldBot } from "../outbound-hold.ts";
import type { json as sendJson } from "../harness/http.ts";
import { PASS } from "./table.ts";
import { HELPER_TOOL_TIMEOUT_MS } from "./helper-tools.ts";

export const EXTRACT_CHECK_PATH = "/api/internal/helpers/extract_check";
export const CONFIRM_CHECK_PATH = "/api/internal/check/confirm";
export const INGEST_STATEMENT_PATH = "/api/internal/helpers/ingest_statement";
export const GET_STATEMENT_LINES_PATH = "/api/internal/helpers/get_statement_lines";

const IMAGE_TYPES: Record<string, ExtractImage["mime"]> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

export interface CheckExtractRouteDeps {
  extractor: Pick<Extractor, "extract">;
  hold: Pick<OutboundHold, "confirmCheck">;
  bot(id: string): OutboundHoldBot | undefined;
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

async function openImage(file: string, ctx: CheckExtractContext): Promise<
  | { ok: true; path: string; source: string; image: ExtractImage; close: () => Promise<void> }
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
  const mime = IMAGE_TYPES[extension];
  if (!mime) {
    await opened.handle.close();
    return { ok: false, error: "file must be a PNG, JPEG or WebP image of the check." };
  }
  if (opened.bytes > EXTRACT_LIMITS.imageBytes) {
    await opened.handle.close();
    return { ok: false, error: "The image is over 1 MB. Make it smaller first." };
  }
  const data = (await opened.handle.readFile()).toString("base64");
  return {
    ok: true,
    path: target,
    source: file,
    image: { mime, data },
    close: () => opened!.handle.close(),
  };
}

function chatPayload(value: Awaited<ReturnType<typeof extractCheckFields>>) {
  if (!value.ok) return value;
  const { safe_for_chat, review, ocr_sidecar, ...rest } = value.value;
  return {
    ok: true as const,
    value: {
      ...rest,
      fields: safe_for_chat,
      review: {
        ...review,
        fields: safe_for_chat,
      },
      ocr_sidecar: ocr_sidecar
        ? { engine: ocr_sidecar.engine, text: maskAccountNumbersInText(ocr_sidecar.text).slice(0, 4_000) }
        : undefined,
    },
  };
}

export function createCheckExtractRoutes(deps: CheckExtractRouteDeps) {
  return async (ctx: CheckExtractContext): Promise<typeof PASS | void> => {
    if (
      ctx.method !== "POST"
      || (
        ctx.path !== EXTRACT_CHECK_PATH
        && ctx.path !== CONFIRM_CHECK_PATH
        && ctx.path !== INGEST_STATEMENT_PATH
        && ctx.path !== GET_STATEMENT_LINES_PATH
      )
    ) {
      return PASS;
    }

    if (ctx.path === GET_STATEMENT_LINES_PATH) {
      const body = await ctx.readBody();
      if (!isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send a JSON object." });
      const statementId = text(body.statement_id);
      if (!statementId) return void ctx.json(ctx.res, 400, { error: "statement_id: opaque id from ingest_statement." });
      const stored = getStatement(statementId, ctx.botId, ctx.threadId);
      if (!stored) return void ctx.json(ctx.res, 404, { error: "Unknown or expired statement_id for this bot and thread." });
      const offset = typeof body.offset === "number" ? body.offset : Number(body.offset ?? 0);
      const limit = typeof body.limit === "number" ? body.limit : Number(body.limit ?? 50);
      const page = pageStatementLines(stored.parse.lines, stored.links, Number.isFinite(offset) ? offset : 0, Number.isFinite(limit) ? limit : 50);
      return void ctx.json(ctx.res, 200, {
        text: JSON.stringify({
          statement_id: stored.id,
          sha256: stored.sha256,
          ...page,
        }),
      });
    }

    if (ctx.path === INGEST_STATEMENT_PATH) {
      const body = await ctx.readBody();
      if (!isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send a JSON object." });
      const file = text(body.file);
      if (!file) return void ctx.json(ctx.res, 400, { error: "file: path to a PDF bank statement in your working folder or attached to this chat." });
      let opened = await ctx.openAttachment?.(file) ?? null;
      let target = opened?.name ?? "";
      if (!opened) {
        try {
          target = await botFileSource(file, ctx.folders);
        } catch (error) {
          if (!(error instanceof PageBundleError)) throw error;
          return void ctx.json(ctx.res, 400, {
            error: error.status === 403
              ? "Only files in your working folder or attached to this conversation can be read."
              : `Nothing was found at ${file.slice(0, 200)}.`,
          });
        }
      }
      if (!opened) {
        const info = await stat(target);
        if (!info.isFile()) return void ctx.json(ctx.res, 400, { error: "file must be a file, not a folder." });
        if (info.size > FILE_MAX_BYTES) return void ctx.json(ctx.res, 400, { error: "The file is over 25 MB. Make it smaller first." });
        const { roots, vmWorkspace } = await ctx.folders();
        opened = await openMessageFile(target, vmWorkspace ? [vmWorkspace, ...roots] : roots);
      }
      if (extname(target).toLowerCase() !== ".pdf") {
        await opened.handle.close();
        return void ctx.json(ctx.res, 400, { error: "file must be a PDF bank statement." });
      }
      const folders = await ctx.folders();
      const workRoot = folders.vmWorkspace ?? folders.roots[0];
      if (!workRoot) {
        await opened.handle.close();
        return void ctx.json(ctx.res, 400, { error: "No working folder is available for extracted check images." });
      }
      const outRel = text(body.out_dir) ?? text(body.images_dir) ?? `statements/${basename(target, ".pdf")}-checks`;
      let imagesDir: string;
      try {
        imagesDir = await botFileSource(outRel, ctx.folders);
      } catch {
        imagesDir = join(workRoot, outRel);
      }
      await mkdir(imagesDir, { recursive: true });
      const abort = new AbortController();
      const disconnected = () => { if (!ctx.res.writableEnded) abort.abort(); };
      ctx.res.once("close", disconnected);
      try {
        await opened.handle.close();
        const maxPagesExplicit = body.max_pages != null;
        const maxImagesExplicit = body.max_images != null;
        const result = await ingestBankStatement(deps.extractor, {
          pdfPath: target,
          sourcePdf: file,
          imagesDir,
          imagesRel: outRel.replaceAll("\\", "/"),
          botId: ctx.botId,
          threadId: ctx.threadId,
          runChecks: body.run_checks === false ? false : true,
          ocr: body.ocr === true ? true : body.ocr === false ? false : undefined,
          today: typeof body.today === "string" ? body.today : undefined,
          maxPages: typeof body.max_pages === "number" ? body.max_pages : undefined,
          maxImages: typeof body.max_images === "number" ? body.max_images : undefined,
          maxPagesExplicit,
          maxImagesExplicit,
        }, { timeoutMs: HELPER_TOOL_TIMEOUT_MS, signal: abort.signal });
        if (abort.signal.aborted) return;
        if (!result.ok) return void ctx.json(ctx.res, result.status, { error: result.error });
        return void ctx.json(ctx.res, 200, {
          text: `${JSON.stringify({
            ...result.value.summary,
            images: result.value.images,
            checks: result.value.checks,
            scanned: result.value.scanned,
            page_count: result.value.page_count,
            source_pdf: file,
            images_dir: outRel.replaceAll("\\", "/"),
          })}\nFull transaction lines are not inlined — call get_statement_lines with statement_id (offset/limit) to page them. For each extracted check that needs a spreadsheet row, call confirm_check with its fields and source_image. Do not invent links when ambiguous; report unmatched checks and reconcile variance to the person.`,
        });
      } finally {
        ctx.res.removeListener("close", disconnected);
      }
    }

    if (ctx.path === EXTRACT_CHECK_PATH) {
      const body = await ctx.readBody();
      if (!isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send a JSON object." });
      const file = text(body.file);
      if (!file) return void ctx.json(ctx.res, 400, { error: "file: path to a PNG, JPEG or WebP check image in your working folder or attached to this chat." });
      let existing = new Set<string>();
      const ledger = text(body.ledger);
      if (ledger) {
        try {
          existing = await readCheckNumbersFromCsv(await botFileSource(ledger, ctx.folders));
        } catch {
          existing = new Set();
        }
      }
      const opened = await openImage(file, ctx);
      if (!opened.ok) return void ctx.json(ctx.res, 400, { error: opened.error });
      const abort = new AbortController();
      const disconnected = () => { if (!ctx.res.writableEnded) abort.abort(); };
      ctx.res.once("close", disconnected);
      try {
        const extracted = await extractCheckFields(deps.extractor, {
          imagePath: opened.path,
          sourceImage: opened.source,
          image: opened.image,
          existingCheckNumbers: existing,
          today: typeof body.today === "string" ? body.today : undefined,
          ocr: body.ocr === true ? true : body.ocr === false ? false : undefined,
        }, { timeoutMs: HELPER_TOOL_TIMEOUT_MS, signal: abort.signal });
        if (abort.signal.aborted) return;
        const payload = chatPayload(extracted);
        if (!payload.ok) return void ctx.json(ctx.res, payload.status, { error: payload.error });
        return void ctx.json(ctx.res, 200, {
          text: `${JSON.stringify({
            ok: payload.value.ok,
            fields: payload.value.fields,
            confidence: payload.value.confidence,
            confidence_overall: payload.value.confidence_overall,
            flags: payload.value.flags,
            written_as_number: payload.value.written_as_number,
            source_image: payload.value.source_image,
            ocr_sidecar: payload.value.ocr_sidecar,
          })}\nDo not write the ledger yet. Call confirm_check with these fields (and the same source_image) so the person can edit and approve. Low-confidence or mismatched fields are flagged — never guess.`,
        });
      } finally {
        ctx.res.removeListener("close", disconnected);
        await opened.close();
      }
    }

    const bot = deps.bot(ctx.botId);
    if (!bot) return void ctx.json(ctx.res, 404, { error: "no such bot" });
    const body = await ctx.readBody().catch(() => null);
    if (!isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send {fields, source_image, confidence?, flags?, ledger?}." });
    const sourceImage = text(body.source_image) ?? text(body.sourceImage);
    if (!sourceImage) return void ctx.json(ctx.res, 400, { error: "source_image: the check image path from extract_check." });
    const fields = parseCheckFields(body.fields);
    const confidence: CheckFieldConfidence = isRecord(body.confidence) ? parseConfidence(body.confidence) : {};
    const flags = Array.isArray(body.flags) ? body.flags.filter(isRecord).map((flag) => ({
      code: String(flag.code ?? "low_confidence") as import("../../shared/check-extract.ts").CheckFlagCode,
      message: String(flag.message ?? "Flagged"),
      fields: Array.isArray(flag.fields) ? flag.fields.filter((name): name is import("../../shared/check-extract.ts").CheckFieldName => typeof name === "string") : undefined,
    })) : validateCheck(fields, confidence).flags;
    const review = checkReviewOf(fields, confidence, flags, sourceImage);
    const ledger = text(body.ledger);
    const answer = await deps.hold.confirmCheck({
      bot,
      threadId: ctx.threadId,
      review,
      privateFields: fields,
      active: ctx.active ?? (() => true),
    });
    if (!answer.ok) return void ctx.json(ctx.res, 409, { error: maskAccountNumbersInText(answer.text) });

    const approvedFields: CheckFields = applyCheckEdits(fields, answer.edits ? normalizeCheckEdits(answer.edits) : null);
    const recheck = validateCheck(approvedFields, confidence);
    let written: { path: string; created: boolean } | undefined;
    if (ledger && answer.approved) {
      try {
        const path = await botFileSource(ledger, ctx.folders);
        written = await appendCheckLedgerCsv(path, approvedFields, {
          source_image: sourceImage,
          confidence,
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
        fields: {
          ...approvedFields,
          account_number: undefined,
          account_number_masked: recheck.safe.account_number_masked,
          micr_line: recheck.safe.micr_line,
        },
        flags: recheck.flags,
        source_image: sourceImage,
        ledger: written ?? null,
        note: written
          ? `Appended one row to ${ledger}. For xlsx, load this CSV with data_load and data_export format xlsx; for Google Sheets, append the same columns via the connected Sheets toolkit.`
          : "Approved. Append with data_export / Sheets using CHECK_LEDGER_COLUMNS, or call confirm_check again with ledger set to a CSV path.",
      })),
    });
  };
}
