# Check ledger (photo → spreadsheet)

Turn a photo of a US check into a spreadsheet row with a strict schema, validation, and a side-by-side confirmation card. Handwriting is assistive: the person always approves before anything is written.

## Tools

| Tool | Role |
| --- | --- |
| `extract_check` | Vision model reads the image into fixed fields + per-field confidence. Optional local OCR sidecar cross-checks. Validates written↔numeric amount, date sanity, ABA routing checksum, duplicate check numbers. Flags problems; never invents fixes. |
| `confirm_check` | Shows image + editable fields. On **Approve**, optionally appends one CSV row (`ledger` path). Batch = one call per check. |

Bundled skill: `check-ledger` (trigger phrases like “check photo”, “check to spreadsheet”).

## Fields

payee, amount_numeric, amount_written, date, memo, check_number, payer_bank, micr_line, routing_number, account_number (masked everywhere outside the private confirm path), plus confidence and flags.

Ledger columns (CSV header order): `date`, `check_number`, `payee`, `amount_numeric`, `amount_written`, `memo`, `payer_bank`, `routing_number`, `account_number_masked`, `micr_line`, `source_image`, `confidence_overall`, `flags`.

## Vision vs local OCR

- **Default:** Decision/extraction vision (`Settings → Decision and extraction`), no extra binary.
- **Optional sidecar** (images stay local):

  | Env | Meaning |
  | --- | --- |
  | `DUSK_CHECK_OCR=off` | Default. Vision only. |
  | `DUSK_CHECK_OCR=rapidocr` | Run RapidOCR CLI (`DUSK_CHECK_OCR_COMMAND` overrides; `{image}` placeholder). |
  | `DUSK_CHECK_OCR=paddleocr` | Run PaddleOCR CLI. |
  | `DUSK_CHECK_OCR=ollama` | POST to local Ollama (`DUSK_CHECK_OCR_URL`, model `DUSK_CHECK_OCR_MODEL`, default `deepseek-ocr`). |

## Privacy

- Check images and full account numbers stay on the machine.
- Tool replies, cards, CSV rows, and logs mask account numbers (`••••` + last four).
- Tests and fixtures use **synthetic** checks only — never real customer checks.

## Spreadsheet output

1. Prefer `confirm_check` with `ledger: "checks/ledger.csv"` so Approve appends a row.
2. **XLSX:** `data_load` the CSV, then `data_export` with `format: "xlsx"`.
3. **Google Sheets:** when the Sheets connector is linked, append the same columns via its toolkit.

## Related

- PDF bank statement ingest + reconcile: [bank-statement.md](bank-statement.md)
- QuickBooks posting: [qbo-posting.md](qbo-posting.md)
- Extraction setup: [decision-model.md](decision-model.md)
- Data tools: skill `data-dashboards` / `data_export`
- OCR landscape notes live outside this tree when researching self-host options; product path is vision + confirm first.
