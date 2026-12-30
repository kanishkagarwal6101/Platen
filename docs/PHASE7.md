# Phase 7 — customer and admin dashboards

Customer modules from SPEC §10 and the production console from SPEC §11. Stage still changes only through `advanceJob()`. Customers see `files_status`, proofs, uploads, CSVs and invoices. Production paths stay admin-only (D-3). Reorder copies an approved snapshot, records `carried_over`, and still requires the approval gate (D-12).

## Customer dashboard

Sign in, then open `/account`.

| Route | Module |
|---|---|
| `/account` | What needs you now: pending proofs, then jobs in progress |
| `/account/orders` | Order history, six-step tracker, reorder |
| `/account/designs` | Saved designs, score out of 100 with reasons, rename, reuse, delete |
| `/account/proofs` | Proofs needing action first, then version history |
| `/account/invoices` | PDF per paid order via a 5-minute signed URL |
| `/account/settings` | Name, phone, addresses. Role and status stay read-only |
| `/orders/[id]` | Tracker, D-3 files, invoice, reorder |

`POST /api/v1/jobs/:id/reorder` needs an approved proof whose hash still matches. If size or material is no longer offered, the new job opens in the designer with the artwork loaded. Editing artwork creates v2, which needs a new approval. Cross-customer ids return 404.

## Admin console

Promote a profile to `admin` in SQL, then open `/admin`. A signed-in customer gets 404.

| Route | Module |
|---|---|
| `/admin` | Queue board on desktop, list on small screens. Filters live in the URL |
| `/admin/jobs/[id]` | Config, artwork, CSV, proofs, files, payment, timeline, advance, reopen |
| `/admin/archive` | Completed jobs, searchable, files still downloadable |
| `/admin/reports` | Paid-order revenue and throughput, accounting CSV |
| `/admin/users` | Search, orders, role, disable or enable |
| `/admin/products` | Config, materials, options, tiers, activity. Saving raises `config_version` |
| `/admin/templates` | List and create from design JSON |
| `/admin/gallery` | Seeded sample-work rows, with engine PNGs |

Advance uses `POST /api/v1/admin/jobs/:id/advance`, which calls `advanceJob()`. Illegal moves return 409. An admin cannot remove their own admin role or disable themselves.

## Grants

If the service role lacks table GRANTs, dashboards that use it show Postgres `42501` and do not pretend the queue is empty. Apply `supabase/migrations/20261230160000_phase7_grants_reports.sql` after the earlier migrations.

## Checks

```bash
npm run typecheck
npm test
npm run lint
npm run build
```
