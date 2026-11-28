---
name: bank-statement
description: "Ingest a PDF bank statement: parse transactions, extract check images through check OCR, link by check#/amount/date, and reconcile balances. Use when the person uploads a statement PDF or asks to reconcile a bank statement."
---

# Bank statement PDF

Never invent transaction amounts or force a check↔line match. Never put full account numbers in chat. Fixtures and demos use synthetic PDFs only.

## Flow

1. Keep the statement PDF in the working folder / chat attachment.
2. Call `ingest_statement` with `file` (and optional `out_dir` for extracted check images).
3. Read `lines`, `links`, `reconcile`, `checks`, and `warnings`.
4. If `reconcile.ok` is false, report the variance plainly before any ledger write.
5. For each extracted check the person wants in a spreadsheet, call `confirm_check` with its fields and `source_image` (reuse the check-ledger confirm path). One check → one confirm.
6. Leave unmatched or ambiguous links for the person; do not pick a winner silently.

## Privacy

- Statement and check images stay on this machine.
- Account numbers are masked in tool replies.
- Scanned pages need Poppler page images plus optional `DUSK_CHECK_OCR` (same as check-ledger).
