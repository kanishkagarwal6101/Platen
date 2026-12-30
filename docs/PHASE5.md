# Phase 5 — proofs, checkout, pipeline

Proof versions, the approval gate, `advanceJob()`, Razorpay checkout, invoices, and accounting CSV. CSV merge stays in Phase 6. Full dashboards stay in Phase 7.

## Proofs

`POST /api/v1/jobs/:id/proofs` snapshots the current design or upload, stores a SHA-256 of canonical JSON, and renders a watermarked PNG. Versions are v1, v2, …. A new version marks earlier pending or approved rows `superseded`.

Customers review at `/proofs/[proofId]`: trim, bleed and safe-area toggles, a PROOF watermark, approve (with the spelling/numbers/layout tick), or request changes (comment required). Staff cannot approve for a customer.

Print files are generated only from the approved snapshot. `canUnlockFiles()` is true only when the latest proof is approved, the hash matches, and the order is paid. Customers see `files_status`, never production paths (D-3).

A local preview that does not persist a version is at `/proofs/preview`.

## Pipeline

`advanceJob()` is the only stage mutator. Illegal moves return 409.

- Designer (D-2): approve, then pay. After payment the system walks `quote → order → artwork → proof`.
- Upload (D-2): pay, staff check, then approve. After payment the system walks `quote → order → artwork`.
- Admin: `proof → production` when files are `ready`; `production → completed`.

Proof versions may exist while a job is still a quote. That does not change its stage.

## Checkout

The server re-prices every job. Client totals are ignored. Designer jobs must be approved to pay. Upload jobs may be paid first.

If Razorpay keys are missing, checkout returns 503 and does not mark an order paid. The browser opens Razorpay Checkout. Verify and the webhook both call `markOrderPaid()`, which runs once. Repeat `x-razorpay-event-id` values are ignored.

Webhook secret `RAZORPAY_WEBHOOK_SECRET` must be set or `/api/webhooks/razorpay` returns 503.

## Invoices and accounting

Paid orders get an invoice PDF marked `TEST MODE: not a valid tax invoice`. Admins can download a Xero-shaped CSV from `/admin/reports`. There is no live Xero API.

## Email

SPEC §12 triggers go through the existing mailer. A failed send is recorded in `email_log` and does not fail the action. Missing SMTP is stored as `SMTP_NOT_CONFIGURED`.

## Apply the schema

This machine has Supabase keys, but `public.divisions` was missing when Phase 5 started. Catalogue pages fall back to seed when PostgREST reports a missing table. After migrations exist, real query errors still surface.

Apply in filename order, then seed:

```bash
# In the Supabase SQL editor, or with the CLI against a project you own:
# supabase/migrations/20261230120000_phase1_schema.sql
# supabase/migrations/20261230120100_phase1_rls_storage.sql
# supabase/migrations/20261230140000_phase5_checkout_lock.sql
# supabase/seed.sql
```

Do not apply these to a remote project unless you own it and the CLI or SQL editor is already configured.

## Try locally

```bash
npm run dev
```

1. Open `/design/draft?product=race-event-numbers`, design, then **Preview proof**.
2. With Supabase migrated: sign in, save the job, **Create proof**, approve, open `/cart` and `/checkout`.
3. Admin: `/admin` then a job, issue a proof or advance.

## Checks

```bash
npm run typecheck
npm test
npm run lint
npm run build
```
