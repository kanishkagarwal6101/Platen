# Digital Heroes — web-to-print platform

Transactional web-to-print platform for a print house with six divisions: labels and stickers, race and event numbers, MTB boards, stamps, trophies, and laser-cut work.

Customers configure, design, proof, pay, track, and reorder online. Staff run every job from quote to production in one console. The storefront is meant to feel modern and Shopify-grade, and to produce real production files rather than stop at an artwork upload.

This repository is the Digital Heroes selection assignment (PRD Level 2, v1.0, March 2026). Build rules live in [`SPEC.md`](./SPEC.md). Ambiguity resolutions live in [`DECISIONS.md`](./DECISIONS.md). The data model lives in [`docs/SCHEMA.md`](./docs/SCHEMA.md).

**Status:** Phase 0 local proofs, Phase 1 foundations, Phase 2 catalogue/pricing, Phase 3 layout/print engine, Phase 4 designer/uploads, and Phase 5 proofs/checkout/pipeline are in the repo. The hub, calculator, configurator, visitor designer, and local proof preview run without a migrated schema by using the seed catalogue. Saving jobs, approving stored proofs, and paying need a connected Supabase project with migrations applied. Razorpay keys are required to start checkout; missing keys return 503 and never mark an order paid. See [`docs/PHASE0.md`](./docs/PHASE0.md), [`docs/PHASE1.md`](./docs/PHASE1.md), [`docs/PHASE2.md`](./docs/PHASE2.md), [`docs/PHASE3.md`](./docs/PHASE3.md), [`docs/PHASE4.md`](./docs/PHASE4.md), and [`docs/PHASE5.md`](./docs/PHASE5.md).

---

## Product summary

A visitor can browse the six divisions, use the instant-price calculator, and design in the browser. Saving, uploading, or paying needs an account. The draft survives signup.

A design is stored as JSON in millimetres. One shared function, `layoutDesign()`, turns it into positioned shapes. The browser preview, the proof, the print PDF, and the print PNG all draw that same output, so what is approved matches what is printed.

Out of scope: subscriptions or recurring billing, quote-request forms, live Xero API calls, corporate account screens, a mobile app, and courier integration. The schema and API leave room for the items the PRD wants later.

---

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router), React, TypeScript `strict` |
| Styling | Tailwind CSS, with design tokens as CSS variables |
| Data, auth, files | Supabase: Postgres, Auth, private Storage buckets |
| Designer canvas | Konva with react-konva, loaded only on the designer route |
| Text geometry | opentype.js 2.x, using TTF files in the repo |
| PDF | pdf-lib 1.17 |
| PNG | @resvg/resvg-js 2.6 |
| PDF upload previews | pdfjs-dist with @napi-rs/canvas |
| CSV | papaparse |
| Validation | Zod, shared by client and server |
| Payments | Razorpay test mode |
| Email | nodemailer over SMTP, with React Email templates |
| Tests | Vitest and Playwright |
| Hosting | Vercel |

Next.js 16 uses `proxy.ts` exporting `proxy`, not `middleware.ts`.

---

## Architecture invariants

- `src/core` is pure TypeScript: no React, Next.js, Supabase, or I/O. The browser and the server share pricing, layout, fitting, constraints, and preflight, so the live price matches the charged price and the preview matches print.
- `layoutDesign()` is the single source of positioned shapes for preview, proof, print PDF, and print PNG.
- `priceJob()` runs in the browser for the live price and again on the server. The server never trusts a price sent by the client.
- Job stage changes only through `advanceJob()`. Illegal moves return 409.
- Print files are created only from an approved proof snapshot, never from the working design. Files unlock only when the latest proof is approved, its hash matches, and the order is paid.
- Money is integer minor units. Geometry is millimetres. Names carry unit suffixes (`Mm`, `Pt`, `Px`, `Minor`).
- Every table and storage bucket has RLS. Server pages, actions, and API routes call `requireUser()` or `requireAdmin()`. `proxy.ts` is convenience, not security.
- A request for another customer's record returns 404, not 403.
- Customers never receive print-ready files. The `production` bucket is admin only.
- Secrets never use a `NEXT_PUBLIC_` prefix. Never commit secret values.

Folder layout:

```
src/
  app/                 routes, including api/v1 and webhooks
  core/                pure TypeScript
  server/              auth, services, rendering, payments, email
  components/
supabase/              migrations, seed.sql
assets/fonts/
tests/                 unit, integration, e2e
docs/SCHEMA.md
```

---

## Local setup

1. Copy names from [`.env.example`](./.env.example) into `.env.local`. Fill values in `.env.local` only. Never commit `.env.local` or any other file that holds credentials.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Run the app:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000), [http://localhost:3000/calculator](http://localhost:3000/calculator), [http://localhost:3000/design/draft?product=race-event-numbers](http://localhost:3000/design/draft?product=race-event-numbers), [http://localhost:3000/proofs/preview](http://localhost:3000/proofs/preview), and [http://localhost:3000/phase0](http://localhost:3000/phase0). The catalogue, instant price, visitor designer, and local proof preview work without a migrated schema. Phase 0 print and PDF-preview checks also run without credentials. Payment and email routes return 503 until keys are set. Saving a job, storing an upload, or paying needs Supabase with migrations applied.

4. Run the checks:

   ```bash
   npm run typecheck
   npm test
   npm run lint
   npm run build
   ```

   `npm test` runs Vitest. Playwright is in the planned stack; e2e tests are not wired yet.

   Optional Phase 0 spike (writes PDF, PNG, preview, and a report under `artifacts/phase0/`):

   ```bash
   npm run phase0:spike
   ```

   Optional Phase 3 print files (writes race, stamp, and label PDF/PNG under `artifacts/phase3/`):

   ```bash
   npm run phase3:print
   ```

Apply `supabase/migrations/` in filename order, then `supabase/seed.sql`, once a Supabase project exists. Until those keys are in `.env.local`, the storefront uses the same seed catalogue locally.

Required environment variable **names** (values stay out of git). Comments live in `.env.example`:

```
NEXT_PUBLIC_SITE_URL=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
NEXT_PUBLIC_RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
ADMIN_NOTIFY_EMAIL=
INTERNAL_SECRET=
CRON_SECRET=
```

---

## Test logins

Create submission-only customer and admin accounts at handover time. Put the emails and passwords in the submission email, not in this repository.

| Role | Email | Password | What the account should contain |
|---|---|---|---|
| Customer | *(set at submission; not stored here)* | *(set at submission; not stored here)* | Orders in several stages, an active proof, a saved design, and an invoice |
| Admin | *(set at submission; not stored here)* | *(set at submission; not stored here)* | A populated queue, a ready 50-row CSV job, and report data |

Do not reuse personal passwords. Do not invent credentials in git.

Razorpay test-mode payment details belong in the submission notes after Phase 0 confirms the merchant account. They are not stored here.

---

## Phase 0 status

Local proofs are in place. The spec still requires these four checks on the **live URL**, not only locally. Details are in [`docs/PHASE0.md`](./docs/PHASE0.md).

### Works locally

- App Router shell, `/phase0`, and `src/proxy.ts` exporting `proxy`.
- Print spike: PDF and PNG for a 210 × 148 mm race number (`GET /api/internal/phase0/print?format=pdf|png|json`).
- PDF upload preview (`GET`/`POST /api/internal/phase0/pdf-preview`) using pdfjs-dist and @napi-rs/canvas.
- Razorpay and nodemailer seams. Without keys, payment and email routes return 503. They do not report a fake successful charge or send.

### Blocked on credentials or accounts

| Check | Status |
|---|---|
| New Vercel account and live URL | Not done |
| New Supabase project | Not done. Session refresh stays off until the URL and publishable key are set |
| Deployed route that outputs a PDF and a PNG | Local only; live URL pending |
| Rendered PDF upload preview on the live URL | Local only; live URL pending |
| One Razorpay GBP test payment | Blocked until `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` exist — this settles D-8 (GBP vs INR) |
| One email to an outside address | Blocked until `SMTP_*` and `EMAIL_FROM` exist |
| Custom SMTP and Confirm email off in Supabase | Owner setup, not local code |

If the GBP test payment is refused, switch currency to INR, load the INR price seed (rates and setup fees × 100), and record the reason in `DECISIONS.md`. Never show one currency and charge another.

## Phase 1 status

Foundations are in the repo: migrations, RLS, seed, auth shells, and permission tests. Details are in [`docs/PHASE1.md`](./docs/PHASE1.md). Auth pages still need a Supabase project.

## Phase 2 status

Catalogue, `priceJob`, the hub, the calculator, and `/products/[slug]` are in place. Every row in `SPEC.md` §6.3 is covered by unit tests. Visitors can configure and price without an account. Checkout and full dashboards are later phases.

## Phase 3 status

`fitText`, `layoutDesign`, production PDF/PNG renderers, and §8.3 filenames are in place. SPEC §7.4 goldens and PDF box tests pass. Generate files with `npm run phase3:print` or `GET /api/internal/print`. Details are in [`docs/PHASE3.md`](./docs/PHASE3.md).

## Phase 4 status

The Konva designer, templates, print-area constraints, local draft autosave, upload preflight, and print-readiness score are in place. Open `/design/draft?product=race-event-numbers` or use **Design this job** on a product page. Saving a job and storing uploads need Supabase. Details are in [`docs/PHASE4.md`](./docs/PHASE4.md).

## Phase 5 status

Proof versions, the approval gate, `advanceJob()`, checkout, webhook handling, TEST MODE invoices, and the accounting CSV are in place. Open `/proofs/preview` after designing, or `/cart` and `/checkout` when signed in. Apply `supabase/migrations/` including `20261230140000_phase5_checkout_lock.sql` before stored proofs and payments. Details are in [`docs/PHASE5.md`](./docs/PHASE5.md).

Later phases (CSV merge through polish) have not started. Each phase ends with passing tests. Do not start a phase while the previous one is failing.

---

## What the owner must configure

Use a **new** Vercel account and a **new** Supabase project. Do not reuse a personal or existing one.

1. **Supabase project** — Postgres, Auth, and Storage. Apply `supabase/migrations/` and `supabase/seed.sql`.
2. **Supabase Auth email** — set custom SMTP **and** turn off "Confirm email". Built-in Supabase mail only delivers to the project team, at about 2 messages per hour, so a reviewer's signup email would never arrive.
3. **SMTP for app email** — a verified domain, or a provider that allows a verified single sender. Resend's `resend.dev` sender only delivers to your own address.
4. **Razorpay test mode** — key id, key secret, and webhook secret. Enable international payments if Phase 0 keeps GBP.
5. **Storage and uploads** — private buckets `artwork`, `proofs`, `invoices`, `production`; public-read `public-media`. Cap uploads at 25 MB. Free Supabase storage is 1 GB total and 50 MB per file.
6. **Vercel** — environment variables, `INTERNAL_SECRET` for the print worker, `CRON_SECRET` for keep-alive. Add a daily cron that runs a small database query so a free Supabase project does not pause after a week of inactivity.
7. **Native packages** — keep resvg and napi-canvas in `serverExternalPackages`; include fonts through `outputFileTracingIncludes`.
8. **Test logins and seed data** — customer and admin accounts as in the table above, created only for submission.
9. **Handover** — live URL, repo access, both logins, and a five-step tour, emailed to the address in the PRD. Keep passwords out of git history.

---

## Known limits

- PDFs use CMYK values converted by formula, with no ICC profile. Output is not claimed as PDF/X (D-15).
- Images in design PDFs are embedded in RGB.
- Delivery is included in the price; `delivery_minor` is 0 (D-10).
- Gallery images are engine-made samples labelled "Sample work" (D-13).
- Invoice PDFs in test mode are marked "TEST MODE: not a valid tax invoice".
- Currency stays GBP unless the Phase 0 Razorpay test forces INR.

---

## Documentation

| File | Purpose |
|---|---|
| [`SPEC.md`](./SPEC.md) | Build spec |
| [`DECISIONS.md`](./DECISIONS.md) | PRD ambiguities and decisions D-1 to D-28 |
| [`docs/SCHEMA.md`](./docs/SCHEMA.md) | Tables, relationships, RLS, storage |
| [`docs/PHASE0.md`](./docs/PHASE0.md) | Phase 0 local proofs and blocked live checks |
| [`docs/PHASE1.md`](./docs/PHASE1.md) | Phase 1 foundations, RLS, and permission tests |
| [`docs/PHASE2.md`](./docs/PHASE2.md) | Phase 2 catalogue, pricing, and storefront |
| [`docs/PHASE3.md`](./docs/PHASE3.md) | Phase 3 layout, fitText, and print engine |
| [`docs/PHASE4.md`](./docs/PHASE4.md) | Phase 4 designer, constraints, uploads, and score |
| [`docs/PHASE5.md`](./docs/PHASE5.md) | Phase 5 proofs, checkout, pipeline, invoices |
| [`.env.example`](./.env.example) | Environment variable names only |
| [`.cursor/rules/project.mdc`](./.cursor/rules/project.mdc) | Always-on project rules |
