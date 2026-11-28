// qbo_preview_postings + qbo_post_approved: review-first QuickBooks Online posting.
import type { ServerResponse } from "node:http";

import {
  parseQboPostLine,
  qboReviewOf,
  qboReviewText,
  type QboPostLine,
  type QboPreview,
} from "../../shared/qbo.ts";
import type { OutboundHold, OutboundHoldBot } from "../outbound-hold.ts";
import { buildQboPreview, postQboPreview, previewJson, readLocalImage } from "../qbo/pipeline.ts";
import type { QboPrefsStore } from "../qbo/prefs.ts";
import type { QboPostingLedger } from "../qbo/posting-ledger.ts";
import { qboAccountingProvider } from "../qbo/provider.ts";
import type { json as sendJson } from "../harness/http.ts";
import { PASS } from "./table.ts";

export const PREVIEW_QBO_PATH = "/api/internal/helpers/qbo_preview_postings";
export const CONFIRM_QBO_PATH = "/api/internal/qbo/post_approved";
export const QBO_PREFS_PATH = "/api/internal/helpers/qbo_prefs";

export interface QboTokenAccount {
  accessToken: string;
  realmId: string;
  apiBase?: string;
}

export interface QboRouteDeps {
  hold: Pick<OutboundHold, "confirmQboPost">;
  bot(id: string): OutboundHoldBot | undefined;
  qboAccount(): QboTokenAccount | null;
  prefs: QboPrefsStore;
  postingLedger: QboPostingLedger;
  fetch?: typeof fetch;
}

export interface QboRouteContext {
  method: string;
  path: string;
  res: ServerResponse;
  json: typeof sendJson;
  botId: string;
  threadId: string;
  readBody: () => Promise<unknown>;
  active?: () => boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function providerFor(deps: QboRouteDeps) {
  const account = deps.qboAccount();
  if (!account) {
    return {
      error:
        "QuickBooks Online is not connected. Connect it in Settings → Connect apps (sandbox Intuit app), then try again.",
    } as const;
  }
  return {
    account,
    provider: qboAccountingProvider({
      realmId: account.realmId,
      accessToken: account.accessToken,
      apiBase: account.apiBase,
      fetch: deps.fetch,
    }),
  } as const;
}

function parseLines(raw: unknown): { ok: true; lines: QboPostLine[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || !raw.length) return { ok: false, error: "lines: give at least one transaction object." };
  const lines: QboPostLine[] = [];
  for (const row of raw.slice(0, 100)) {
    const parsed = parseQboPostLine(row);
    if (!parsed.ok) return parsed;
    lines.push(parsed.value);
  }
  return { ok: true, lines };
}

export function createQboRoutes(deps: QboRouteDeps) {
  return async (ctx: QboRouteContext): Promise<typeof PASS | void> => {
    if (ctx.method !== "POST") return PASS;
    if (ctx.path !== PREVIEW_QBO_PATH && ctx.path !== CONFIRM_QBO_PATH && ctx.path !== QBO_PREFS_PATH) return PASS;

    const bot = deps.bot(ctx.botId);
    if (!bot) return void ctx.json(ctx.res, 404, { error: "no such bot" });
    const body = (await ctx.readBody().catch(() => null)) as Record<string, unknown> | null;
    if (!body || !isRecord(body)) return void ctx.json(ctx.res, 400, { error: "Send a JSON body." });

    if (ctx.path === QBO_PREFS_PATH) {
      const patch: Parameters<QboPrefsStore["write"]>[0] = {};
      if (typeof body.auto_post === "boolean") patch.autoPost = body.auto_post;
      if (typeof body.attach_images === "boolean") patch.attachImages = body.attach_images;
      if (typeof body.bank_account_id === "string") patch.defaults = { ...(patch.defaults ?? {}), bankAccountId: body.bank_account_id };
      const prefs = Object.keys(patch).length ? deps.prefs.write(patch) : deps.prefs.read();
      return void ctx.json(ctx.res, 200, {
        text: JSON.stringify({
          auto_post: prefs.autoPost,
          attach_images: prefs.attachImages,
          bank_account_id: prefs.defaults.bankAccountId ?? null,
          category_by_payee: prefs.defaults.categoryByPayee,
          note: "auto_post defaults to false (review-first). attach_images defaults to false. Vendors are never auto-created.",
        }),
      });
    }

    const ready = providerFor(deps);
    if ("error" in ready) return void ctx.json(ctx.res, 400, { error: ready.error });
    const { account, provider } = ready;

    if (ctx.path === PREVIEW_QBO_PATH) {
      const parsed = parseLines(body.lines);
      if (!parsed.ok) return void ctx.json(ctx.res, 400, { error: parsed.error });
      const preview = await buildQboPreview(
        provider,
        deps.prefs.read(),
        {
          lines: parsed.lines,
          bankAccountId: typeof body.bank_account_id === "string" ? body.bank_account_id : undefined,
          categoryAccountId: typeof body.category_account_id === "string" ? body.category_account_id : undefined,
          createMissingEntities: body.create_missing_entities === true,
          attachImages: body.attach_images === true,
        },
        { realmId: account.realmId, ledger: deps.postingLedger },
      );
      return void ctx.json(ctx.res, 200, {
        text: previewJson(preview),
        preview,
        review: qboReviewOf(preview),
      });
    }

    const parsed = parseLines(body.lines);
    if (!parsed.ok) return void ctx.json(ctx.res, 400, { error: parsed.error });
    const prefs = deps.prefs.read();
    const preview = await buildQboPreview(
      provider,
      prefs,
      {
        lines: parsed.lines,
        bankAccountId: typeof body.bank_account_id === "string" ? body.bank_account_id : undefined,
        categoryAccountId: typeof body.category_account_id === "string" ? body.category_account_id : undefined,
        createMissingEntities: body.create_missing_entities === true,
        attachImages: body.attach_images === true ? true : body.attach_images === false ? false : prefs.attachImages,
      },
      { realmId: account.realmId, ledger: deps.postingLedger },
    );

    const autoOnly = body.auto_post === true;
    if (autoOnly) {
      if (!prefs.autoPost) {
        return void ctx.json(ctx.res, 400, {
          error:
            "auto_post is off (review-first default). Call qbo_prefs with auto_post:true only after the person opts in, or call qbo_post_approved without auto_post to show the preview card.",
        });
      }
      const result = await postQboPreview(provider, deps.prefs, preview, {
        realmId: account.realmId,
        ledger: deps.postingLedger,
        autoOnly: true,
        ledgerPath: typeof body.ledger === "string" ? body.ledger : undefined,
        readImage: readLocalImage,
      });
      return void ctx.json(ctx.res, 200, {
        text: JSON.stringify({ mode: "auto_post", ...result }, null, 2),
      });
    }

    const review = qboReviewOf(preview);
    const answer = await deps.hold.confirmQboPost({
      bot,
      threadId: ctx.threadId,
      review,
      active: ctx.active ?? (() => true),
    });
    if (!answer.ok) return void ctx.json(ctx.res, 409, { error: answer.text });
    if (!answer.approved) {
      return void ctx.json(ctx.res, 200, { text: "The person cancelled. Nothing was posted to QuickBooks." });
    }

    const toPost: QboPreview = {
      ...preview,
      create_missing_entities: preview.create_missing_entities || body.create_missing_entities === true,
    };
    const result = await postQboPreview(provider, deps.prefs, toPost, {
      realmId: account.realmId,
      ledger: deps.postingLedger,
      ledgerPath: typeof body.ledger === "string" ? body.ledger : undefined,
      readImage: readLocalImage,
    });
    return void ctx.json(ctx.res, 200, {
      text: JSON.stringify(
        {
          approved: true,
          summary: qboReviewText(review),
          ...result,
        },
        null,
        2,
      ),
    });
  };
}
