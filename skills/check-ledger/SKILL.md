---
name: check-ledger
description: "Turn photos of US checks into a validated CSV/XLSX (or Google Sheets) ledger with human confirmation. Use when the person sends check photos or asks to log deposits/checks into a spreadsheet."
---

# Check ledger

Photos of handwritten checks are error-prone. Never guess amounts or MICR digits. Never put full account numbers in chat.

## Flow (every check)

1. Save or keep the check image in the working folder / chat attachment (PNG, JPEG, WebP; under 1 MB for extract).
2. Call `extract_check` with `file` (and `ledger` if a CSV already exists, so duplicate check numbers are flagged).
3. Read the JSON: fields, confidence, `flags`. Treat every flag as something the person must see. Do not invent corrections.
4. Call `confirm_check` with `fields`, `source_image`, `confidence`, `flags`, and preferably `ledger` (a CSV path such as `checks/ledger.csv`). Wait for Approve.
5. One check → one confirm → one row. For a batch of photos, repeat steps 2–4 per image.

## After approve

- With `ledger` set, `confirm_check` appends a CSV row (account number masked; `source_image` kept as a local reference).
- For **xlsx**: `data_load` the CSV, then `data_export` `format: "xlsx"`.
- For **Google Sheets** (when connected): append the same columns as `CHECK_LEDGER_COLUMNS` (date, check_number, payee, amount_numeric, amount_written, memo, payer_bank, routing_number, account_number_masked, micr_line, source_image, confidence_overall, flags).

## Privacy

- Check images stay on this machine. Do not upload them to third-party OCR unless the person configured a local sidecar.
- Account numbers are masked in tool replies and on the confirm card. Never paste a full account number into chat or logs.
- Optional local OCR: env `DUSK_CHECK_OCR=rapidocr|paddleocr|ollama` (off by default). Cloud vision uses the configured Decision/extraction model only.

## What not to do

- Do not write the ledger before `confirm_check` returns approved.
- Do not silently pick between mismatched numeric and written amounts.
- Do not use real customer checks in tests or demos — synthetic samples only.
