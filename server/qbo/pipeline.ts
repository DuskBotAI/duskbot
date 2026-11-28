// Build QBO previews and post approved items through AccountingProvider.
// Vendor/customer create never runs on auto-post; only after explicit create_missing + Approve.
import { readFile } from "node:fs/promises";
import { basename, extname } from "node:path";

import type { AccountingProvider } from "../../shared/accounting-provider.ts";
import {
  autoPostEligible,
  entityFromAccounting,
  isDuplicateAgainst,
  matchPayeeToEntities,
  normalizePayeeKey,
  postingIdempotencyKey,
  qboReviewOf,
  type QboAccountRef,
  type QboEntityRef,
  type QboPostLine,
  type QboPostPrefs,
  type QboPreview,
  type QboPreviewItem,
} from "../../shared/qbo.ts";
import type { QboPrefsStore } from "./prefs.ts";
import type { QboPostingLedger } from "./posting-ledger.ts";
import { writeQboTxnIdToCsv } from "./writeback.ts";

export interface PreviewInput {
  lines: QboPostLine[];
  bankAccountId?: string;
  categoryAccountId?: string;
  /** Propose create-missing on the card; still requires Approve. Never used by auto-post. */
  createMissingEntities?: boolean;
  attachImages?: boolean;
}

function pickBank(accounts: QboAccountRef[], prefs: QboPostPrefs, override?: string): QboAccountRef | null {
  if (override) {
    const hit = accounts.find((a) => a.id === override);
    if (hit) return hit;
  }
  if (prefs.defaults.bankAccountId) {
    const hit = accounts.find((a) => a.id === prefs.defaults.bankAccountId);
    if (hit) return hit;
  }
  return accounts.find((a) => a.role === "bank") ?? accounts[0] ?? null;
}

function pickCategory(
  accounts: QboAccountRef[],
  prefs: QboPostPrefs,
  payee: string,
  override?: string,
): { account: QboAccountRef | null; fromMemory: boolean } {
  if (override) {
    const hit = accounts.find((a) => a.id === override);
    if (hit) return { account: hit, fromMemory: false };
  }
  const remembered = prefs.defaults.categoryByPayee[normalizePayeeKey(payee)];
  if (remembered) {
    const hit = accounts.find((a) => a.id === remembered);
    if (hit) return { account: hit, fromMemory: true };
  }
  const category = accounts.find((a) => a.role === "category");
  return { account: category ?? null, fromMemory: false };
}

export async function buildQboPreview(
  provider: AccountingProvider,
  prefs: QboPostPrefs,
  input: PreviewInput,
  options: { realmId: string; ledger?: QboPostingLedger } = { realmId: "" },
): Promise<QboPreview> {
  const [vendorsRaw, customersRaw, accounts, purchaseKeys] = await Promise.all([
    provider.listVendors(),
    provider.listCustomers(),
    provider.listAccounts(),
    provider.existingPurchaseKeys(),
  ]);
  const vendors: QboEntityRef[] = vendorsRaw.map(entityFromAccounting);
  const customers: QboEntityRef[] = customersRaw.map(entityFromAccounting);
  const bank = pickBank(accounts, prefs, input.bankAccountId);
  const attach_images = input.attachImages ?? prefs.attachImages;
  const create_missing_entities = input.createMissingEntities === true;
  const items: QboPreviewItem[] = [];

  for (const line of input.lines) {
    const entities = line.kind === "purchase_check" ? vendors : customers;
    const vendor_match = matchPayeeToEntities(line.payee, entities);
    const { account: category, fromMemory } = pickCategory(accounts, prefs, line.payee, input.categoryAccountId);
    let duplicate =
      line.kind === "purchase_check"
        ? isDuplicateAgainst(line, purchaseKeys)
        : { is_duplicate: false as const, reason: "Deposit duplicate scan is check-based; none applied." };

    if (!duplicate.is_duplicate && options.ledger && options.realmId) {
      const idem = postingIdempotencyKey({
        realmId: options.realmId,
        kind: line.kind,
        check_number: line.check_number,
        amount: line.amount,
        date: line.date,
      });
      const prior = await options.ledger.get(idem);
      if (prior) {
        duplicate = {
          is_duplicate: true,
          existing_id: prior.qboTxnId,
          reason: `Already posted (idempotency ledger ${prior.qboTxnId}).`,
        };
      }
    }

    const blockers: string[] = [];
    if (!bank) blockers.push("No bank account available in QBO.");
    if (!category) blockers.push("No category/expense account available in QBO.");
    if (!vendor_match.best && !create_missing_entities) {
      blockers.push("No vendor/customer match — confirm create-if-missing to add one.");
    }
    if (duplicate.is_duplicate) blockers.push("Duplicate of an existing QBO transaction.");

    const draft: QboPreviewItem = {
      line,
      entity: vendor_match.best,
      vendor_match,
      bank_account: bank ?? { id: "", name: "(missing bank)", role: "bank" },
      category_account: category ?? { id: "", name: "(missing category)", role: "category" },
      category_from_memory: fromMemory,
      duplicate,
      auto_post_eligible: false,
      blockers,
    };
    draft.auto_post_eligible = autoPostEligible(draft);
    items.push(draft);
  }

  return { items, attach_images, create_missing_entities };
}

export interface PostResult {
  posted: Array<{ line: QboPostLine; qbo_txn_id: string; skipped?: string; idempotent?: boolean }>;
  created_entities: QboEntityRef[];
  writebacks: Array<{ path: string; qbo_txn_id: string }>;
}

export async function postQboPreview(
  provider: AccountingProvider,
  prefsStore: QboPrefsStore,
  preview: QboPreview,
  options: {
    realmId: string;
    ledger: QboPostingLedger;
    /** Only post auto-eligible items (requires prefs.autoPost). Never creates entities. */
    autoOnly?: boolean;
    ledgerPath?: string;
    readImage?(path: string): Promise<Uint8Array | null>;
  },
): Promise<PostResult> {
  const prefs = prefsStore.read();
  if (options.autoOnly && !prefs.autoPost) {
    return { posted: [], created_entities: [], writebacks: [] };
  }

  const created_entities: QboEntityRef[] = [];
  const posted: PostResult["posted"] = [];
  const writebacks: PostResult["writebacks"] = [];

  for (const item of preview.items) {
    if (options.autoOnly && !item.auto_post_eligible) {
      posted.push({ line: item.line, qbo_txn_id: "", skipped: "Not eligible for auto-post." });
      continue;
    }
    if (item.duplicate.is_duplicate) {
      posted.push({
        line: item.line,
        qbo_txn_id: item.duplicate.existing_id ?? "",
        skipped: item.duplicate.reason,
        idempotent: true,
      });
      continue;
    }
    if (!item.bank_account.id || !item.category_account.id) {
      posted.push({ line: item.line, qbo_txn_id: "", skipped: "Missing bank or category account." });
      continue;
    }

    const idemKey = postingIdempotencyKey({
      realmId: options.realmId,
      kind: item.line.kind,
      check_number: item.line.check_number,
      amount: item.line.amount,
      date: item.line.date,
    });
    const prior = await options.ledger.get(idemKey);
    if (prior) {
      posted.push({ line: item.line, qbo_txn_id: prior.qboTxnId, skipped: "Already in posting ledger.", idempotent: true });
      continue;
    }

    let entity = item.entity;
    if (!entity) {
      // Hard rule: never create vendors/customers on auto-post.
      if (options.autoOnly || !preview.create_missing_entities) {
        posted.push({
          line: item.line,
          qbo_txn_id: "",
          skipped: options.autoOnly
            ? "Auto-post refuses to create vendors/customers."
            : "No entity and create-if-missing is off.",
        });
        continue;
      }
      const created =
        item.line.kind === "purchase_check"
          ? await provider.createVendor(item.line.payee)
          : await provider.createCustomer(item.line.payee);
      entity = entityFromAccounting(created);
      created_entities.push(entity);
    }

    const txn =
      item.line.kind === "purchase_check"
        ? await provider.createPurchaseCheck({
            bankAccountId: item.bank_account.id,
            vendorId: entity.id,
            categoryAccountId: item.category_account.id,
            amount: item.line.amount,
            date: item.line.date,
            check_number: item.line.check_number,
            memo: item.line.memo,
          })
        : await provider.createDeposit({
            bankAccountId: item.bank_account.id,
            customerId: entity.id,
            categoryAccountId: item.category_account.id,
            amount: item.line.amount,
            date: item.line.date,
            memo: item.line.memo,
          });

    const saved = await options.ledger.putIfAbsent({
      key: idemKey,
      realmId: options.realmId,
      qboTxnId: txn.id,
      kind: item.line.kind,
      check_number: item.line.check_number,
      amount: item.line.amount,
      date: item.line.date,
      payee: item.line.payee,
      postedAt: Date.now(),
    });

    prefsStore.rememberCategory(item.line.payee, item.category_account.id);

    if (preview.attach_images && item.line.source_image && options.readImage && provider.attachImage) {
      const bytes = await options.readImage(item.line.source_image);
      if (bytes) {
        const ext = extname(item.line.source_image).toLowerCase();
        const contentType = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
        await provider.attachImage(txn.id, basename(item.line.source_image) || "check.jpg", bytes, contentType);
      }
    }

    posted.push({
      line: item.line,
      qbo_txn_id: saved.record.qboTxnId,
      ...(saved.inserted ? {} : { idempotent: true, skipped: "Concurrent post; reused ledger id." }),
    });
    if (options.ledgerPath) {
      const wb = await writeQboTxnIdToCsv(options.ledgerPath, item.line, saved.record.qboTxnId);
      if (wb.updated) writebacks.push({ path: wb.path, qbo_txn_id: saved.record.qboTxnId });
    }
  }

  return { posted, created_entities, writebacks };
}

export function previewJson(preview: QboPreview): string {
  return JSON.stringify({ review: qboReviewOf(preview), items: preview.items }, null, 2);
}

export async function readLocalImage(path: string): Promise<Uint8Array | null> {
  try {
    return await readFile(path);
  } catch {
    return null;
  }
}
