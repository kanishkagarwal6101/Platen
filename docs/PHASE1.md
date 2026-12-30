# Phase 1 — foundations

Migrations, RLS, seed, auth, roles, and app shells. Phase 0 print and preview routes are unchanged.

## What works without Supabase

- Public pages, `/phase0`, and Phase 0 API routes.
- `src/proxy.ts` skips session refresh when `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is missing.
- `/login`, `/signup`, `/reset-password`, `/account/*`, and `/admin/*` render a clear “Supabase is not configured” message.
- `/api/v1/*` returns 503 with `SUPABASE_NOT_CONFIGURED`.
- Unit tests for password rules, protected paths, 404 mapping, and migration/RLS coverage.

## What needs your Supabase project

1. Create a new Supabase project.
2. Apply `supabase/migrations/` in filename order, then `supabase/seed.sql`.
3. Turn **off** Confirm email, and set custom SMTP if you want auth mail (SPEC platform traps).
4. Put the project URL, publishable key, and secret key in `.env.local`. Never commit values.
5. Sign up in the app. The database trigger creates a profile, a personal account, and an owner membership.
6. Promote an admin (no password belongs in this repo):

```sql
update public.profiles
set role = 'admin'
where id = '<auth user uuid>';
```

Signed URLs last 5 minutes. Storage paths start with the account uuid, except `production` (admin only) and `public-media`.

## Permission tests

Without a live project:

```bash
npm test
```

That runs unit tests, including static checks that every table has RLS and that customers have no policy on `print_runs`, `print_files`, `webhook_events`, or `settings`.

Against a project that already has migrations and seed applied:

```bash
npx vitest run tests/integration/permissions.test.ts
```

The integration file reads `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SECRET_KEY` from the environment. If any is missing, the suite is skipped. It creates temporary users and deletes them afterwards.

SPEC §15 also asks for the same checks through the HTTP API. With the app running and a session cookie:

- Customer B: `GET /api/v1/orders/:id`, `/api/v1/proofs/:id`, `/api/v1/orders/:id/invoice` for customer A’s ids → 404
- Customer: `GET /api/v1/admin/jobs` → 404
- Customer: `GET /api/v1/storage?bucket=production&path=…` → 404

## App routes added in this phase

Public: `/login`, `/signup`, `/reset-password`.  
Customer shell: `/account`, `/account/orders`, `/account/designs`, `/account/proofs`, `/account/invoices`, `/account/settings`.  
Admin shell: `/admin`, `/admin/reports`, `/admin/archive`, `/admin/users`, `/admin/products`, `/admin/templates`, `/admin/gallery`.

Designer, checkout, and full dashboards are later phases. Shell pages show empty states on purpose.
