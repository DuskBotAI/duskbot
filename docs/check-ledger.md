# Check ledger (photo → spreadsheet)

Turn a photo of a US check into a spreadsheet row with a strict schema, validation, and a side-by-side confirmation card. Handwriting is assistive: the person always approves before anything is written.

## Tools

| Tool | Role |
| --- | --- |
| `extract_check` | Vision model reads the image into fixed fields + per-field confidence. Optional local OCR sidecar runs as an **independent** second reader (not prompt grounding). Validates written↔numeric amount (integer cents), date sanity, ABA routing checksum, duplicates (check # scoped to routing + account last4; payee+amount+date warn). Returns an opaque `extraction_id`. Flags problems; never invents fixes. |
| `confirm_check` | `extraction_id` + optional `ledger`. Server loads stored values, **always recomputes** validation, shows image + editable fields + privacy disclosure. Caller-supplied fields/flags are rejected. On **Approve**, optionally appends one CSV row. Batch = one call per check (batch review card planned). |

Bundled skill: `check-ledger` (trigger phrases like “check photo”, “check to spreadsheet”).

## Fields

payee, amount_numeric (cent-quantized dollars), amount_written, date, memo, check_number, payer_bank, micr_line, routing_number, account_number (masked everywhere outside the private confirm path), plus confidence and flags.

Ledger columns (CSV header order): `date`, `check_number`, `payee`, `amount_numeric`, `amount_written`, `memo`, `payer_bank`, `routing_number`, `account_number_masked`, `micr_line`, `source_image`, `confidence_overall`, `flags`.

CSV cells neutralize formula injection (`=+-@` / tab / CR). Appends are atomic (locked rewrite).

## Vision vs local OCR

- **Default:** Decision/extraction vision (`Settings → Decision and extraction`), no extra binary. Images are normalized server-side (EXIF autorotate, long edge ~1600–2048; HEIC when the host can convert) before extract — phone photos may exceed 1 MB on disk.
- **Optional sidecar** (images stay local; argv array, never a shell string):

  | Env | Meaning |
  | --- | --- |
  | `DUSK_CHECK_OCR=off` | Default. Vision only. |
  | `DUSK_CHECK_OCR=rapidocr` | Run RapidOCR CLI (`DUSK_CHECK_OCR_ARGV` JSON argv with `{image}`). |
  | `DUSK_CHECK_OCR=paddleocr` | Run PaddleOCR CLI. |
  | `DUSK_CHECK_OCR=ollama` | POST to local Ollama (`DUSK_CHECK_OCR_URL`, model `DUSK_CHECK_OCR_MODEL`, default `deepseek-ocr`). |
  | `DUSK_CHECK_LOCAL_ONLY=1` | Refuse non-local (non-gateway) extractors. |

Sidecar outcomes are `{ ran: true, engine, text }` or `{ ran: false, reason }`.

## Privacy

- Check images and full account numbers stay on the machine except when a cloud Decision/extraction model is configured — the confirm card discloses that.
- Local-only mode (`DUSK_CHECK_LOCAL_ONLY`) refuses cloud extractors.
- Tool replies, cards, CSV rows, and logs mask account numbers (`••••` + last four). Masking is idempotent; masked values never round-trip into stored account numbers.
- Tests and fixtures use **synthetic** checks only — never real customer checks.

## Spreadsheet output

1. Prefer `confirm_check` with `ledger: "checks/ledger.csv"` so Approve appends a row.
2. **XLSX:** `data_load` the CSV, then `data_export` with `format: "xlsx"`.
3. **Google Sheets:** when the Sheets connector is linked, append the same columns via its toolkit.

## Related

- Extraction setup: [decision-model.md](decision-model.md)
- Data tools: skill `data-dashboards` / `data_export`
- Batch review card / local CheckReader / statement→QBO: follow-up roadmap issues
