import { describe, expect, it } from "vitest";

import {
  autoPostEligible,
  buildDepositBody,
  buildPurchaseCheckBody,
  duplicateKey,
  isDuplicateAgainst,
  matchPayeeToEntities,
  normalizePayeeKey,
  parseQboPostLine,
  payeeSimilarity,
  qboReviewOf,
  statementSideToKind,
  type QboAccountRef,
  type QboEntityRef,
  type QboPostLine,
  type QboPreview,
} from "./qbo.ts";

describe("payee fuzzy match", () => {
  it("normalizes and scores near names", () => {
    expect(normalizePayeeKey("  Acme, LLC. ")).toBe("acme llc");
    expect(payeeSimilarity("Acme LLC", "ACME L.L.C.")).toBeGreaterThan(0.85);
    expect(payeeSimilarity("Acme", "Completely Different")).toBeLessThan(0.4);
  });

  it("proposes a best match only above threshold; create otherwise", () => {
    const vendors: QboEntityRef[] = [
      { id: "1", name: "Acme Supplies", type: "Vendor" },
      { id: "2", name: "Beta Tools", type: "Vendor" },
    ];
    const hit = matchPayeeToEntities("Acme Supply", vendors);
    expect(hit.best?.id).toBe("1");
    expect(hit.needs_create).toBe(false);
    const miss = matchPayeeToEntities("Zebra Unknown", vendors);
    expect(miss.best).toBeNull();
    expect(miss.needs_create).toBe(true);
  });
});

describe("duplicate guard", () => {
  it("keys on check# + amount + date", () => {
    expect(duplicateKey({ check_number: "1042", amount: 12.5, date: "2024-06-01" })).toBe("1042|1250|2024-06-01");
    const map = new Map([["1042|1250|2024-06-01", "txn-9"]]);
    expect(isDuplicateAgainst({ check_number: "1042", amount: 12.5, date: "2024-06-01" }, map)).toEqual({
      is_duplicate: true,
      existing_id: "txn-9",
      reason: expect.stringContaining("txn-9"),
    });
    expect(isDuplicateAgainst({ check_number: "1043", amount: 12.5, date: "2024-06-01" }, map).is_duplicate).toBe(false);
  });
});

describe("auto-post gate", () => {
  const entity: QboEntityRef = { id: "v1", name: "Acme", type: "Vendor" };
  it("requires high confidence, reconciled, non-duplicate, matched entity, no blockers", () => {
    expect(
      autoPostEligible({
        line: { confidence: 0.9, reconciled: true },
        duplicate: { is_duplicate: false },
        entity,
        blockers: [],
      }),
    ).toBe(true);
    expect(
      autoPostEligible({
        line: { confidence: 0.5, reconciled: true },
        duplicate: { is_duplicate: false },
        entity,
        blockers: [],
      }),
    ).toBe(false);
    expect(
      autoPostEligible({
        line: { confidence: 0.9, reconciled: false },
        duplicate: { is_duplicate: false },
        entity,
        blockers: [],
      }),
    ).toBe(false);
    expect(
      autoPostEligible({
        line: { confidence: 0.9, reconciled: true },
        duplicate: { is_duplicate: true },
        entity,
        blockers: [],
      }),
    ).toBe(false);
  });
});

describe("payload builders", () => {
  it("builds Purchase Check and Deposit bodies", () => {
    expect(
      buildPurchaseCheckBody({
        bankAccountId: "35",
        vendorId: "56",
        categoryAccountId: "7",
        amount: 42.1,
        date: "2024-03-01",
        check_number: "1001",
        memo: "office",
      }),
    ).toMatchObject({
      PaymentType: "Check",
      DocNumber: "1001",
      TxnDate: "2024-03-01",
      PrivateNote: "office",
      EntityRef: { value: "56", type: "Vendor" },
    });
    expect(
      buildDepositBody({
        bankAccountId: "35",
        customerId: "9",
        categoryAccountId: "4",
        amount: 10,
        date: "2024-03-02",
      }),
    ).toMatchObject({
      DepositToAccountRef: { value: "35" },
      Line: [{ DetailType: "DepositLineDetail", DepositLineDetail: { Entity: { type: "Customer", value: "9" } } }],
    });
  });
});

describe("parse + review", () => {
  it("parses lines and builds a review card payload", () => {
    const parsed = parseQboPostLine({
      kind: "purchase_check",
      date: "2024-01-02",
      amount: 11.2,
      payee: "Acme",
      check_number: "88",
      confidence: 0.91,
      reconciled: true,
    });
    expect(parsed.ok).toBe(true);
    const line = (parsed as { value: QboPostLine }).value;
    const bank: QboAccountRef = { id: "35", name: "Checking", role: "bank" };
    const cat: QboAccountRef = { id: "7", name: "Office", role: "category" };
    const preview: QboPreview = {
      attach_images: false,
      create_missing_entities: false,
      items: [
        {
          line,
          entity: { id: "56", name: "Acme", type: "Vendor" },
          vendor_match: matchPayeeToEntities("Acme", [{ id: "56", name: "Acme", type: "Vendor" }]),
          bank_account: bank,
          category_account: cat,
          category_from_memory: true,
          duplicate: { is_duplicate: false, reason: "ok" },
          auto_post_eligible: true,
          blockers: [],
        },
      ],
    };
    const review = qboReviewOf(preview);
    expect(review.items[0]!.entity_action).toBe("match");
    expect(review.attach_images).toBe(false);
    expect(statementSideToKind("debit")).toBe("purchase_check");
    expect(statementSideToKind("credit")).toBe("deposit");
  });
});
