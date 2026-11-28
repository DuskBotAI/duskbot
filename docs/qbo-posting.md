# QuickBooks Online posting

Post confirmed check/statement rows into QuickBooks Online through an **AccountingProvider** abstraction (QBO is the first implementation). Builds on the [check ledger](check-ledger.md) and [bank statement](bank-statement.md) tools. **Default is review-first**: nothing is written to QBO until the person approves a preview card via outbound-hold.

## Connect

1. Create an Intuit developer app (OAuth 2.0) with the Accounting scope.
2. Set `DUSK_OAUTH_QBO_CLIENT_ID` and `DUSK_OAUTH_QBO_CLIENT_SECRET` in the environment (release builds bake them like other native connectors).
3. In dusk bot: **Settings → Connect apps → QuickBooks Online**. Tokens (access + refresh) and the company `realmId` are sealed in the encrypted app-tokens store and refreshed automatically.
4. API host defaults to **sandbox**. Set `DUSK_QBO_PRODUCTION=1` only when intentionally using production books. CI always injects a **mocked Intuit API** and never hits real companies.

## Tools

| Tool | Role |
| --- | --- |
| `qbo_preview_postings` | Fuzzy vendor/customer match (no auto-create), remembered categories, duplicate + idempotency guards, auto-post eligibility. No QBO write. |
| `qbo_post_approved` | Outbound-hold preview card → Approve → Purchase (Check) or Deposit; CSV `qbo_txn_id` writeback; Mongo/local posting-ledger row. |
| `qbo_prefs` | Read/update `auto_post` (default **false**), `attach_images` (default **false**), default bank account. |

Bundled skill: `qbo-posting`.

## Mapping

- **Debit / check** → QBO **Purchase** with `PaymentType: Check`, bank `AccountRef`, `EntityRef` Vendor, `DocNumber` = check #, `TxnDate`, amount line, `PrivateNote` = memo.
- **Credit / deposit** → QBO **Deposit** to the bank account with customer + category line.

## Guards

- **Duplicate**: same check # + amount + date already in QBO → skip / flag.
- **Idempotency ledger**: `qbo_postings` Mongo collection when `MONGODB_URI` is set (unique `key`); otherwise a local sealed JSON file. Re-posts of the same key reuse the stored QBO txn id.
- **Vendor/customer**: fuzzy match; **create only after** the person confirms (`create_missing_entities` + Approve). Auto-post never creates entities.
- **Categories**: remembered per payee after a successful post.
- **Attach check image**: optional; **OFF by default**.
- **Auto-post**: opt-in only for high-confidence, reconciled, non-duplicate, matched-entity items; otherwise the preview card is required.

## Related

- Check photo path: [check-ledger.md](check-ledger.md)
- Statement ingest: [bank-statement.md](bank-statement.md)
- Connect apps / native OAuth: [composio.md](composio.md)
- Mongo: [mongodb.md](mongodb.md)
