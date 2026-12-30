# Phase 0 — local proofs

This note records what was scaffolded and what still needs live credentials. `SPEC.md` §17 Phase 0 also requires a Vercel deploy, a new Supabase project, one Razorpay GBP test payment, and one email to an outside address. Those live checks are still open.

## Versions

| Tool | Version |
|---|---|
| Next.js | 16.5.3 |
| React | 19.3.1 |
| Node.js | 22.22.0 (`x64` build; this Mac is Apple Silicon, so Node is running under Rosetta) |
| TypeScript | 5.9.3 |
| pdf-lib | 1.17.1 |
| opentype.js | 2.0.2 |
| @resvg/resvg-js | 2.6.2 |
| pdfjs-dist | 6.5.438 |
| @napi-rs/canvas | 1.2.1 |

Next.js 16 installed successfully. `src/proxy.ts` exports `proxy`.

## Run locally

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000) and [http://localhost:3000/phase0](http://localhost:3000/phase0).

Other checks:

```bash
npm run typecheck
npm test
npm run lint
npm run build
npm run phase0:spike
```

`npm run phase0:spike` writes `artifacts/phase0/race-number.pdf`, `race-number.png`, `race-number-preview.png`, and `report.json`.

Copy names from `.env.example` into `.env.local` when credentials exist. Do not commit values.

## What works locally

- App Router shell with SPEC §13 tokens (`#EEF0EF` base, `#BF3608` accent, Jost + IBM Plex Sans from `assets/fonts`).
- Print spike: 210 × 148 mm race number, 3 mm bleed, MediaBox/BleedBox = full page, TrimBox = trim, outlined Jost Bold, CMYK formula colours, 2551 × 1819 px PNG at 300 dpi.
- Routes: `GET /api/internal/phase0/print?format=pdf|png|json`.
- PDF upload preview: `GET`/`POST /api/internal/phase0/pdf-preview` using pdfjs-dist + @napi-rs/canvas. Rejects non-`%PDF` bytes, empty files, files over 25 MB, encrypted files, and page counts other than 1.
- `PaymentProvider` (Razorpay) and mailer (nodemailer) seams, HMAC helpers, webhook route.
- Without keys, payment and email routes return 503. They do not report a fake successful charge or send.
- `src/core` is pure TypeScript.

## Blocked on user credentials / accounts

| Phase 0 item | Status |
|---|---|
| New Vercel account and live URL | Not done in this pass |
| New Supabase project | Not done. `proxy.ts` skips session refresh until URL and publishable key are set |
| Razorpay GBP test payment (settles D-8) | Blocked until `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` exist |
| Email to an outside address | Blocked until SMTP_* and `EMAIL_FROM` exist |
| Custom SMTP + Confirm email off in Supabase | Owner setup, not local code |

## Spec deviations in this pass

- `create-next-app` enabled Cache Components. That config rejects `runtime` / `dynamic` exports on the native Phase 0 routes, so Cache Components and Partial Prefetching are off for now.
- The print spike is a dedicated Phase 0 renderer. Full `layoutDesign()` belongs to Phase 3.
- `/login` is a stub so `proxy.ts` has a redirect target.
- Later-phase folders exist as `.gitkeep` placeholders only.
- Local Phase 0 routes run without `INTERNAL_SECRET`. Once that env var is set, those routes require `x-internal-secret`.
- This machine’s Node binary is `x64`, so native packages installed the Darwin x64 builds.
