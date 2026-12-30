# Phase 2 — catalogue and pricing

`priceJob`, the public hub, the instant calculator, and the product configurator. Phase 0 and Phase 1 routes are unchanged.

## What works without Supabase

- `/`, `/calculator`, and `/products/[slug]` load the local copy of `supabase/seed.sql`.
- Visitors can change size, material, options, and quantity. The price updates in the browser with no network request.
- `GET /api/v1/products`, `GET /api/v1/products/:slug`, and `POST /api/v1/price` re-price on the server from those same seed rates.
- Other `/api/v1/*` routes still return 503 with `SUPABASE_NOT_CONFIGURED`.

## What needs your Supabase project

1. Apply `supabase/migrations/` and `supabase/seed.sql`.
2. Set the project URL, publishable key, and secret key in `.env.local`. Never commit values.
3. With those keys present, the storefront reads the live catalogue. VAT and currency come from `settings`.

The designer (`/design/draft`), uploads, checkout, gallery pages, and dashboards stay in later phases.

## Pricing tests

```bash
npm test
```

`tests/unit/pricing.test.ts` asserts every row in `SPEC.md` §6.3, plus the 99/100, 249/250, 499/500, and 999/1000 tier breaks.
