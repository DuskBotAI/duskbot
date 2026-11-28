# Bank statement PDF (ingest + reconcile)

Turn a PDF bank statement into structured transactions, linked check images, and a begin/end (+ running-balance) reconcile. Builds on the [check ledger](check-ledger.md) tools: embedded check images go through `extract_check`; spreadsheet writes still require `confirm_check`.

Companion data (extracted images, opaque `statement_id` TTL hold) stays on the machine under the bot folder / in-process store. Cloud-side ingest indexes, when added later, belong in Dusk MongoDB (see [mongodb.md](mongodb.md)) keyed by account-last4 + period + full-file SHA-256 — not new JSON state files.

## Tools

| Tool | Role |
| --- | --- |
| `ingest_statement` | Layout-aware parse; extract check-sized embedded images (pdf.js worker + filters); optional check OCR; global best-score link; reconcile totals + running balance. Returns `statement_id` + summary (not full lines). |
| `get_statement_lines` | Page lines for a prior `statement_id` (`offset` / `limit`). |
| `extract_check` / `confirm_check` | Per-check review and optional CSV append (unchanged). |

Bundled skill: `bank-statement` (trigger phrases like “bank statement PDF”, “reconcile statement”).

## Flow

1. Put the PDF in the working folder or attach it to chat.
2. Call `ingest_statement` with `file` (optional `out_dir`, `run_checks`, `ocr`, `today`, `max_pages`, `max_images`).
3. Read the summary JSON: `statement_id`, `sha256`, `header`, `line_count`, `links`, `reconcile`, `checks`, `warnings`.
4. Page rows with `get_statement_lines`.
5. For each check image that should become a ledger row, call `confirm_check` with that check’s fields and `source_image`.
6. Tell the person about unmatched checks, ambiguous links, running-balance breaks, and any reconcile variance — never invent a match.

Defaults refuse silent partial work: more than 8 scanned OCR pages or 40 check-sized images fails unless `max_pages` / `max_images` is set explicitly.

## Text vs scanned

- **Text-layer PDFs:** local PDF.js (same path as other document text).
- **Embedded check images:** pdf.js in a limited worker (concurrency + memory caps); size/aspect filters drop logos; skips are counted.
- **Scanned pages:** Poppler `pdftoppm` for page images, then optional local OCR sidecar (`DUSK_CHECK_OCR`, same as check ledger). Without Poppler + OCR, use a text PDF.

## Cache identity

Page-image OCR cache dirs and ingest identity use the **full-file SHA-256** of the PDF (not a partial prefix).

## Privacy

- Statement PDFs, check images, and full account numbers stay on the machine.
- Tool replies mask account numbers.
- Tests and fixtures use **synthetic** statements only — never real customer PDFs.

## Verification

Focused unit tests (synthetic PDFs only):

```bash
pnpm exec vitest run shared/bank-statement.test.ts server/bank-statement
```

Follow [verification/README.md](verification/README.md): launch an isolated fixture; never mutate the person’s live app data.

## Related

- Check photo path: [check-ledger.md](check-ledger.md)
- Extraction setup: [decision-model.md](decision-model.md)
- MongoDB rules: [mongodb.md](mongodb.md)
