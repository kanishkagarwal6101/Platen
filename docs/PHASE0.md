# Phase 0 — print and payment proofs

Phase 0 proved the risky parts before the rest of the platform: a print PDF and PNG, a PDF upload preview, Razorpay, and email.

## Live checks

| Check | Status |
|---|---|
| Vercel deployment | Done: [https://platen-rose.vercel.app](https://platen-rose.vercel.app) |
| Supabase project | Done |
| PDF and PNG from the deployed app | Done. `/phase0` and `/api/internal/phase0/print` |
| PDF upload preview on the live URL | Done |
| Razorpay test payment | Done in INR. A GBP payment was refused because the merchant account accepts domestic Indian cards only |
| Email to an outside address | Done through SMTP |

## Local checks

```bash
npm run phase0:spike
```

This writes a race-number PDF, PNG, preview, and report under `artifacts/phase0/`. Those files are not committed.

`/phase0` is a developer check page. Customers use the shop, designer, proof, and checkout instead.
