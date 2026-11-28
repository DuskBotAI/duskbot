# Bank statement PDF (ingest + reconcile)

Turn a PDF bank statement into structured transactions, linked check images, and a begin/end balance reconcile. Builds on the [check ledger](check-ledger.md) tools: embedded check images go through `extract_check`; spreadsheet writes still require `confirm_check`.

## Tool

| Tool | Role |
| --- | --- |
| `ingest_statement` | Parse the transaction table; extract embedded check images; optionally run check OCR on each; link image↔line by check # / amount / date; reconcile beginning vs ending balances. |
| `extract_check` / `confirm_check` | Per-check review and optional CSV append (unchanged). |

Bundled skill: `bank-statement` (trigger phrases like “bank statement PDF”, “reconcile statement”).

## Flow

1. Put the PDF in the working folder or attach it to chat.
2. Call `ingest_statement` with `file` (optional `out_dir`, `run_checks`, `ocr`, `today`).
3. Read the JSON: `header`, `lines`, `links`, `reconcile`, `checks`, `warnings`.
4. For each check image that should become a ledger row, call `confirm_check` with that check’s fields and `source_image`.
5. Tell the person about unmatched checks, ambiguous links, and any reconcile variance — never invent a match.

## Text vs scanned

- **Text-layer PDFs:** local PDF.js (same path as other document text).
- **Scanned pages:** Poppler `pdftoppm` for page images, then optional local OCR sidecar (`DUSK_CHECK_OCR`, same as check ledger). Without Poppler + OCR, use a text PDF.

## Privacy

- Statement PDFs, check images, and full account numbers stay on the machine.
- Tool replies mask account numbers.
- Tests and fixtures use **synthetic** statements only — never real customer PDFs.

## Related

- Check photo path: [check-ledger.md](check-ledger.md)
- QuickBooks posting: [qbo-posting.md](qbo-posting.md)
- Extraction setup: [decision-model.md](decision-model.md)
