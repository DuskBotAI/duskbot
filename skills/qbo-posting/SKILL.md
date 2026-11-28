---
name: qbo-posting
description: "Post confirmed statement/check ledger rows into QuickBooks Online with preview approval, duplicate guards, and opt-in auto-post. Use when the person asks to send checks or deposits to QBO / QuickBooks."
---

# QuickBooks Online posting

Never post to QuickBooks without approval unless the person has clearly opted into auto-post. Never create a vendor or customer unless they confirmed create-if-missing on the card — **never on auto-post**. Never attach check images unless they asked (default OFF). Tests use a mocked Intuit API only — never real books in CI.

## Prerequisites

1. Connect **QuickBooks Online** in Settings → Connect apps (Intuit OAuth; tokens sealed in encrypted app-tokens store; refresh automatic).
2. Prefer rows already confirmed via `confirm_check` / reconciled via `ingest_statement`.

## Flow (default: review-first)

1. Call `qbo_preview_postings` with `lines` (each: `kind` `purchase_check`|`deposit`, `date`, `amount`, `payee`, optional `check_number`, `memo`, `confidence`, `reconciled`, `source_image`).
2. Read the JSON: vendor/customer matches, duplicates / idempotency hits, blockers, `auto_post_eligible`.
3. Call `qbo_post_approved` with the same lines (and optional `ledger` CSV path for `qbo_txn_id` writeback). Wait for **Post to QuickBooks** on the outbound-hold card.
4. Debits/checks → Purchase (PaymentType Check); credits → Deposit. DocNumber = check #; PrivateNote = memo.
5. Tell the person which txn ids landed and which were skipped (duplicates / blockers / ledger hits).

## Opt-in auto-post (strict gates)

- Default `qbo_prefs.auto_post` is **false**.
- Only after the person clearly opts in, call `qbo_prefs` with `auto_post: true`.
- Then `qbo_post_approved` with `auto_post: true` posts only items that are **all** of: high-confidence, reconciled, non-duplicate, matched existing entity — everything else still needs a card. Auto-post **never** creates vendors/customers.

## Create vendor/customer

- Fuzzy match first. If no match, set `create_missing_entities: true` on preview/post **and** get Approve on the card before create. No auto-create.

## Attach images

- `attach_images` defaults **false** (OFF). Turn on only when the person asks.

## What not to do

- Do not post before `qbo_post_approved` returns approved (unless opted-in auto-post of eligible rows).
- Do not invent vendor matches or silently create entities.
- Do not use real customer QuickBooks companies in tests — mocked Intuit API / sandbox only.
