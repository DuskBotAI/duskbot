---
name: check-ledger
description: "Turn photos of US checks into a validated CSV/XLSX (or Google Sheets) ledger with human confirmation. Use when the person sends check photos or asks to log deposits/checks into a spreadsheet."
---

# Check ledger

Photos of handwritten checks are error-prone. Never guess amounts or MICR digits. Never put full account numbers in chat.

## Flow (every check)

1. Save or keep the check image in the working folder / chat attachment (PNG, JPEG, WebP, or HEIC).
2. Call `extract_check` with `file` (and `ledger` if a CSV already exists, so duplicate check numbers are flagged for the same routing + account last4).
3. Read the JSON: `extraction_id`, fields, confidence, `flags`, `privacy`. Treat every flag as something the person must see. Do not invent corrections.
4. Call `confirm_check` with **only** `extraction_id` and preferably `ledger` (a CSV path such as `checks/ledger.csv`). Do not pass fields, confidence, or flags — the server loads them and recomputes validation. Wait for Approve.
5. One check → one confirm → one row. For a batch of photos, repeat steps 2–4 per image (a multi-check batch card is planned later).

## After approve

- With `ledger` set, `confirm_check` appends a CSV row (account number masked; `source_image` kept as a local reference; formula-safe cells).
- For **xlsx**: `data_load` the CSV, then `data_export` `format: "xlsx"`.
- For **Google Sheets** (when connected): append the same columns as `CHECK_LEDGER_COLUMNS` (date, check_number, payee, amount_numeric, amount_written, memo, payer_bank, routing_number, account_number_masked, micr_line, source_image, confidence_overall, flags).

## Privacy

- The confirm card discloses when a cloud Decision/extraction model reads the image.
- `DUSK_CHECK_LOCAL_ONLY=1` refuses non-local extractors.
- Account numbers are masked in tool replies and on the confirm card. Never paste a full account number into chat or logs.
- Optional local OCR: env `DUSK_CHECK_OCR=rapidocr|paddleocr|ollama` (off by default). OCR is an independent second reader, not vision grounding.

## What not to do

- Do not write the ledger before `confirm_check` returns approved.
- Do not silently pick between mismatched numeric and written amounts.
- Do not pass or suppress validation flags on `confirm_check`.
- Do not use real customer checks in tests or demos — synthetic samples only.
