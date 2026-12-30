# Phase 6 — CSV merge and print worker

Parse, map, and validate variable-data CSVs, proof a contact sheet, render per-row PDF/PNG through `layoutDesign()`, batch the worker at 25 rows, and let admins download a ZIP after the approval and payment gate.

## CSV

`POST /api/v1/jobs/:id/csv` parses on the server with papaparse. Limits: UTF-8, header row, 500 rows, 1 MB. Values stay text so `007` survives. The customer confirms column matches. Every included row goes through `fitText()`. Errors read like `Row 48, name: too long to print at the minimum size.` Any error blocks the proof unless those rows are excluded. Duplicate race numbers warn and are allowed.

Quantity = included rows × copies per row, capped at 500 while a CSV is attached. After payment a CSV may be replaced only with the same number of rows.

Required columns are the `field` names on the design, not a hard-coded product list. Race, MTB, and trophy templates already set those fields.

## Proof

The snapshot stores parsed included rows. The proof page shows a contact sheet of the first row, the last row, and the row with the longest value in each field, plus a search box for any row. Row previews stay watermarked. Customers never receive production files (D-3).

## Worker

Approval plus payment creates a `print_runs` row and calls `/api/internal/print-worker` with `after()`. The worker claims the run with `lease_until`, renders 25 rows, uploads a PDF and PNG for each, then calls itself. Fixed filenames and upserts make retries safe. After the last batch it builds the main `J1-PRINT.pdf` (split if it would exceed 50 MB), counts row files, and only then sets `ready`.

The worker route uses `INTERNAL_SECRET` when that secret is set. The worker and the ZIP route both check `canUnlockFiles()`.

Admin status polling restarts an expired lease. The keep-alive cron is the backstop. Failed runs have a Retry button.

## ZIP

`GET /api/v1/admin/jobs/:id/files/zip` is admin only and only after approval, payment, and `files_status = ready`. Customers receive 404.

## Schema

Live Supabase on this machine may still have no app tables. CSV parse, validate, and contact-sheet preview work locally. Saving a CSV on a job, creating a stored proof, or running the worker returns `SCHEMA_MISSING` until migrations are applied. This app does not run remote DDL.

## Try locally

```bash
npm run dev
```

1. Open `/design/draft?product=race-event-numbers`. The Classic bib template already has `number` and `name` fields.
2. Download the sample CSV from the CSV panel, or use:

```csv
number,name
007,Alex
1042,Sam
```

3. Upload it, confirm the column mapping, then **Check rows and preview contact sheet**.
4. Or open `/csv/preview?product=race-event-numbers` after designing.

Saving the CSV on a job, approving a stored proof, paying, and downloading production files need Supabase with migrations applied.

## Checks

```bash
npm run typecheck
npm test
npm run lint
npm run build
```
