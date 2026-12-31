# Platen

Platen is a web-to-print platform for a print house with six divisions: labels and stickers, race and event numbers, MTB boards, stamps, trophies, and laser-cut work.

Customers configure a product, design it in the browser or upload finished artwork, approve a proof, pay, track the job, and reorder. Staff run every job from quote to production in one console, then download print-ready files.

Where a product rule was left open, the choice is recorded in [`DECISIONS.md`](./DECISIONS.md). The data model is in [`docs/SCHEMA.md`](./docs/SCHEMA.md).

**Live site:** [https://platen-rose.vercel.app](https://platen-rose.vercel.app)

Payments run in Razorpay test mode, in INR. No real money is taken.

---

## Live site

Use one window for the customer path, and another for admin.

1. Open the [home page](https://platen-rose.vercel.app). Pick a division, set a size, and watch the VAT-inclusive price update.
2. Design in the browser, or upload a PDF, SVG, or PNG. Stay inside the print area.
3. Get a proof, approve it or request changes, then pay with the test card below.
4. Sign in as the customer and check orders, proofs, saved designs, invoices, and reorder.
5. Sign in as admin. Move a job through the pipeline and download the print files.

### Razorpay test card

Use this only on the live site or a local copy that has Razorpay **test** keys. These cards fail in live mode.

| Field | Value |
|---|---|
| Card number | `4100 2800 0000 1007` |
| Network | Visa debit, domestic India |
| Expiry | Any future date, for example `12/30` |
| CVV | Any 3 digits, for example `123` |
| Name | Any name |
| OTP | Any 4 to 10 digits, for example `1234` |

After Pay, Razorpay shows a mock bank page. An OTP of 4 to 10 digits succeeds. An OTP shorter than 4 digits fails.

If that card is refused, use Mastercard `5555 5100 0008 1006` with the same expiry, CVV, and OTP rules. Do not use an international test card. This merchant account accepts domestic Indian cards only.

Designed jobs must be approved before payment. Uploaded artwork can be paid for first; staff then check the file and issue a proof.

---

## What the platform does

- **Catalogue.** Six parameter-driven products. Size, material, orientation, extras, and quantity are configured, not sold as one SKU per size.
- **Pricing.** Instant per-unit prices, automatic volume discounts, and VAT-inclusive totals. The server recalculates the price at checkout.
- **Designer.** Templates, text, fonts, colours, logos, and move / resize / rotate, locked to the print area. Text can shrink to fit, with tracking and min/max size.
- **Uploads.** Finished PDF, SVG, or PNG artwork, checked before it is stored.
- **Proofs.** Numbered versions, approve or request changes, and a log of who decided which version and when. Print files stay locked until the latest proof is approved.
- **Print files.** Server-side PDF and PNG with bleed, named and foldered by order. CSV jobs produce one file per row.
- **Accounts.** Order history, saved designs, invoices, and one-click reorder.
- **Admin.** Searchable job queue, pipeline stages, file download, products, templates, users, reports, archive, and a Xero-ready accounting export.

Out of scope: subscriptions, quote-request forms, live Xero API calls, corporate account screens, a mobile app, and courier booking.

---

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 16, React, TypeScript `strict` |
| Styling | Tailwind CSS |
| Data, auth, files | Supabase: Postgres, Auth, private Storage |
| Designer | Konva, loaded only on the designer route |
| Text geometry | opentype.js, with TTF files in the repo |
| PDF / PNG | pdf-lib, @resvg/resvg-js |
| PDF upload preview | pdfjs-dist with @napi-rs/canvas |
| Payments | Razorpay test mode |
| Email | nodemailer over SMTP |
| Tests | Vitest |
| Hosting | Vercel |

Next.js 16 uses `proxy.ts`, not `middleware.ts`.

---

## How it is built

- `src/core` is pure TypeScript. Pricing, layout, fitting, and preflight run in the browser and again on the server.
- `layoutDesign()` is the single source of positioned shapes for the preview, the proof, the print PDF, and the print PNG.
- The server never trusts a price, role, stage, or approval sent by the client.
- Job stage changes only through `advanceJob()`.
- Print files are created only from an approved proof snapshot.
- Money is integer minor units. Geometry is millimetres.
- Every table and storage bucket has row-level security. Another customer's record returns 404.
- Customers never receive print-ready files.

```
src/app          routes, including api/v1 and webhooks
src/core         pure TypeScript
src/server       auth, rendering, payments, email
src/components
supabase         migrations and seed.sql
assets/fonts
tests            unit and integration
docs/SCHEMA.md
```

---

## Run it locally

1. Copy names from [`.env.example`](./.env.example) into `.env.local`. Put values only in `.env.local`.
2. Install and start:

   ```bash
   npm install
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000).

The catalogue, calculator, gallery, visitor designer, local proof preview, and local CSV merge work without a migrated database. Saving, uploading, paying, and the dashboards need Supabase.

Apply migrations in filename order, then `supabase/seed.sql`:

1. `supabase/migrations/20261230120000_phase1_schema.sql`
2. `supabase/migrations/20261230120100_phase1_rls_storage.sql`
3. `supabase/migrations/20261230140000_phase5_checkout_lock.sql`
4. `supabase/migrations/20261230160000_phase7_grants_reports.sql`
5. `supabase/migrations/20261230180000_phase8_gallery_specs.sql`
6. `supabase/migrations/20261230190000_inr_fallback.sql`
7. `supabase/migrations/20261230200000_platen_brand.sql`

Checks:

```bash
npm run typecheck
npm test
npm run lint
npm run build
```

Environment variable names, with no values:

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

## Known limits

- Print PDFs use CMYK values converted by formula, with no ICC profile. The output is not claimed as PDF/X.
- Logos and uploaded PDFs keep the colours they were supplied in. One-colour products print black only.
- AI files can be stored, but they are not proofed automatically. Staff replace them with a PDF from the job page.
- Delivery is included in the price.
- Gallery images are made with this engine and labelled "Sample work".
- Test-mode invoices are marked "TEST MODE: not a valid tax invoice".
- Currency is INR. A GBP test payment was refused because the Razorpay merchant account accepts domestic Indian cards only.

---

## Documentation

| File | Purpose |
|---|---|
| [`DECISIONS.md`](./DECISIONS.md) | Product decisions and why they were made |
| [`docs/SCHEMA.md`](./docs/SCHEMA.md) | Tables, relationships, RLS, storage |
| [`SPEC.md`](./SPEC.md) | Build notes used while making the app |
| [`.env.example`](./.env.example) | Environment variable names only |
