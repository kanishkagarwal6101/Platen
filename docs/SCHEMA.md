# Schema

Data model for the Digital Heroes web-to-print platform. Source: `SPEC.md` §5, with pipeline, proof, and storage rules from §5.2, §5.3, §8, and §9.

Conventions:

- Primary keys are `uuid` unless noted.
- Timestamps are `timestamptz` in UTC.
- Every table has `created_at`.
- Money is integer minor units (pence while currency is GBP; paise if Phase 0 switches to INR). Never floating point.
- Geometry in JSON documents is millimetres.
- Orders and designs belong to an **account**, not only to a user, so corporate ordering later means adding members.

`is_admin()` and `is_member(account_id)` are `security definer` functions with a fixed `search_path`. Both also require `profiles.status = 'active'`.

Apply migrations in filename order, then `supabase/seed.sql`:

1. `supabase/migrations/20261230120000_phase1_schema.sql`
2. `supabase/migrations/20261230120100_phase1_rls_storage.sql`
3. `supabase/migrations/20261230140000_phase5_checkout_lock.sql`
4. `supabase/migrations/20261230160000_phase7_grants_reports.sql`
5. `supabase/migrations/20261230180000_phase8_gallery_specs.sql`
6. `supabase/migrations/20261230190000_inr_fallback.sql`
7. `supabase/migrations/20261230200000_platen_brand.sql`

---

## Entity relationship diagram

```mermaid
erDiagram
  auth_users ||--|| profiles : "id"
  profiles ||--o{ account_members : "user_id"
  accounts ||--o{ account_members : "account_id"
  accounts ||--o{ orders : "account_id"
  accounts ||--o{ saved_designs : "account_id"
  accounts ||--o{ assets : "account_id"

  divisions ||--o{ products : "division_id"
  divisions ||--o{ gallery_items : "division_id"
  products ||--o{ materials : "product_id"
  products ||--o{ product_options : "product_id"
  products ||--o{ price_tiers : "product_id"
  products ||--o{ templates : "product_id"
  products ||--o{ jobs : "product_id"
  products ||--o{ saved_designs : "product_id"

  orders ||--o{ jobs : "order_id"
  orders ||--o{ payments : "order_id"
  orders ||--|| invoices : "order_id"
  orders }o--o| orders : "reordered_from"
  profiles ||--o{ orders : "placed_by"

  jobs ||--o{ job_events : "job_id"
  jobs ||--o{ proofs : "job_id"
  jobs ||--o{ print_runs : "job_id"
  jobs ||--o{ assets : "job_id"
  proofs ||--o{ proof_decisions : "proof_id"
  proofs ||--o{ print_runs : "proof_id"
  proofs ||--o{ saved_designs : "source_proof_id"
  proof_decisions }o--o| proof_decisions : "original_decision_id"
  print_runs ||--o{ print_files : "print_run_id"

  orders ||--o{ email_log : "order_id"
  jobs ||--o{ email_log : "job_id"
```

`webhook_events` and `settings` stand alone: they are not owned by an account. Customers have no RLS policy on those tables, or on `print_runs` and `print_files`.

---

## People

Signup creates one `profiles` row, one personal `accounts` row, and one `account_members` row, through a database trigger.

### `profiles`

One row per authenticated user. `id` equals `auth.users.id`.

| Column | Notes |
|---|---|
| `id` | PK, FK to `auth.users.id` |
| `full_name` | Display name |
| `phone` | Optional contact |
| `role` | `customer` \| `admin` |
| `status` | `active` \| `disabled` |
| `created_at` | UTC |

Customers cannot write `role` or `status`. Restrict that with column grants, not UI. An admin cannot remove their own admin role or disable themselves.

### `accounts`

Billing party. Personal at signup; `business` is ready for later corporate use.

| Column | Notes |
|---|---|
| `id` | PK |
| `name` | Account name |
| `type` | `personal` \| `business` |
| `billing_address` | jsonb |
| `vat_number` | Optional |
| `created_at` | UTC |

### `account_members`

Who may act for an account.

| Column | Notes |
|---|---|
| `account_id` | FK `accounts.id` |
| `user_id` | FK `profiles.id` |
| `role` | `owner` \| `member` |
| `created_at` | UTC |

Primary key: `(account_id, user_id)`.

---

## Catalogue

Each division starts with **one** flexible product. Size, material, orientation, and quantity are parameters on the job, not extra SKUs.

### `divisions`

The six print families: labels and stickers, race and event numbers, MTB boards, stamps, trophies, laser-cut work.

| Column | Notes |
|---|---|
| `id` | PK |
| `slug` | URL key |
| `name` | Display name |
| `code` | Short code |
| `description` | Copy for the hub |
| `sort_order` | Hub order |
| `active` | Soft hide |
| `created_at` | UTC |

A seventh division must be addable by seed alone (`SPEC.md` §16).

### `products`

| Column | Notes |
|---|---|
| `id` | PK |
| `division_id` | FK `divisions.id` |
| `slug` | URL key |
| `name` | Display name |
| `config` | jsonb `ProductConfig`: size range, shapes, print rules, CSV flag, setup fee, base rate |
| `config_version` | Raised on product edits |
| `active` | Retired products stay on existing jobs via snapshot |
| `created_at` | UTC |

Existing jobs keep their own config snapshot. A product edit never rewrites a paid or in-flight job.

### `materials`

| Column | Notes |
|---|---|
| `id` | PK |
| `product_id` | FK `products.id` |
| `name` | Display name |
| `rate_per_cm2` | Integer rate used by `priceJob` |
| `swatch` | Colour or preview token |
| `active` | Soft hide |
| `created_at` | UTC |

Seed at least two materials per product.

### `product_options`

| Column | Notes |
|---|---|
| `id` | PK |
| `product_id` | FK `products.id` |
| `group_key` | Option group, for example finish |
| `label` | Display label |
| `price_per_unit` | Integer minor-unit related rate |
| `is_default` | Default in the group |
| `active` | Soft hide |
| `created_at` | UTC |

### `price_tiers`

Volume discounts. Unique `(product_id, min_qty)`. Discount applies to print cost, not the setup fee.

| Column | Notes |
|---|---|
| `id` | PK |
| `product_id` | FK `products.id` |
| `min_qty` | Floor, for example 100 |
| `discount_bp` | Basis points, 0–9000 |
| `created_at` | UTC |

Seed for every product: 100+ → 10%, 250+ → 15%, 500+ → 20%, 1,000+ → 30%.

### `templates`

| Column | Notes |
|---|---|
| `id` | PK |
| `product_id` | FK `products.id` |
| `name` | Display name |
| `group_name` | Template group |
| `design` | jsonb; positions as fractions of the safe area |
| `thumbnail_path` | `public-media` |
| `active` | Soft hide |
| `created_at` | UTC |

Seed at least three templates per product. Fractions convert to millimetres when the template is opened.

### `gallery_items`

| Column | Notes |
|---|---|
| `id` | PK |
| `division_id` | FK `divisions.id` |
| `title` | Display title |
| `image_path` | `public-media` |
| `specs` | jsonb shown on the gallery card: size, material, and the configurator fields used by “Make one like this” |
| `is_sample` | True for engine-made samples (D-13) |
| `sort_order` | Display order |
| `created_at` | UTC |

---

## Orders

One draft order per account is the cart: partial unique index on `account_id where status = 'draft'`.

### `orders`

| Column | Notes |
|---|---|
| `id` | PK |
| `order_number` | Unique; from a Postgres sequence |
| `account_id` | FK `accounts.id` |
| `placed_by` | FK `profiles.id` |
| `status` | `draft` \| `paid` \| `cancelled` |
| `currency` | From settings; GBP unless Phase 0 switches to INR |
| `net_minor` | Integer, ≥ 0 |
| `vat_minor` | Integer, ≥ 0 |
| `delivery_minor` | Integer, ≥ 0; stored as 0 (D-10) |
| `gross_minor` | Integer, ≥ 0 |
| `billing` | jsonb snapshot at checkout |
| `delivery` | jsonb snapshot at checkout |
| `reordered_from` | Nullable FK `orders.id` |
| `paid_at` | Set when payment is verified |
| `created_at` | UTC |

Order totals are the sum of job VAT lines, so invoice lines and totals agree. Index: `orders(account_id)`. Trigram index on order number for admin search.

### `jobs`

The pipeline unit. Stage lives here, not on the order (D-14).

| Column | Notes |
|---|---|
| `id` | PK |
| `order_id` | FK `orders.id` |
| `job_no` | Job number within the order (`J1`, `J2`, …) |
| `product_id` | FK `products.id` |
| `config` | jsonb snapshot of size, material, options, print rules |
| `quantity` | ≥ 1; 1–500 when a CSV is attached |
| `price_snapshot` | jsonb result of server `priceJob` |
| `net_minor` | Integer, ≥ 0 |
| `vat_minor` | Integer, ≥ 0 |
| `gross_minor` | Integer, ≥ 0 |
| `artwork_source` | `designer` \| `upload` |
| `working_design` | jsonb current editor state; **not** the print source |
| `stage` | Pipeline stage; see below |
| `files_status` | `locked` \| `generating` \| `ready` \| `failed` |
| `needs_staff_check` | True for uploads (D-2) |
| `due_date` | Optional production date |
| `archived_at` | Hides completed jobs from the active queue, and hides unpaid quotes removed from the cart (D-46) |
| `created_at` | UTC |

Indexes: `jobs(stage, created_at)`, `jobs(product_id)`. Size, material, and quantity freeze after payment. Only artwork can change. A CSV may be replaced only with the same number of rows. Completed jobs are retained and never deleted.

### `job_events`

Append-only audit of pipeline moves and related actions. A trigger blocks update and delete.

| Column | Notes |
|---|---|
| `id` | PK |
| `job_id` | FK `jobs.id` |
| `actor_id` | FK `profiles.id`; null means system |
| `type` | Event type |
| `from_stage` | Previous stage |
| `to_stage` | New stage |
| `note` | Optional reason |
| `meta` | jsonb |
| `created_at` | UTC |

Every legal stage change goes through `advanceJob()`, which writes a `job_events` row in the same transaction.

### `saved_designs`

| Column | Notes |
|---|---|
| `id` | PK |
| `account_id` | FK `accounts.id` |
| `product_id` | FK `products.id` |
| `name` | Customer-facing name |
| `config` | jsonb configuration |
| `design` | jsonb artwork |
| `readiness_score` | 0–100 (D-4) |
| `source_proof_id` | Nullable FK `proofs.id` |
| `thumbnail_path` | Private or public path as implemented |
| `created_at` | UTC |

Approving a proof saves the artwork to the account automatically. The customer can rename, reuse, or delete it.

### `assets`

Customer uploads: logos, finished artwork, CSVs.

| Column | Notes |
|---|---|
| `id` | PK |
| `account_id` | FK `accounts.id` |
| `job_id` | Nullable FK `jobs.id` |
| `kind` | `logo` \| `artwork` \| `csv` |
| `path` | Storage path from a generated id, never the user filename |
| `mime` | Confirmed from file bytes |
| `bytes` | Size |
| `width_px` | Images |
| `height_px` | Images |
| `sha256` | Content hash, also stored on proof snapshots |
| `created_at` | UTC |

Uploads cap at 25 MB. CSVs cap at 500 rows and 1 MB.

---

## Proofs and files

Print files are generated **only from the approved proof snapshot**, never from `jobs.working_design`.

### `proofs`

| Column | Notes |
|---|---|
| `id` | PK |
| `job_id` | FK `jobs.id` |
| `version` | Integer; unique `(job_id, version)` |
| `snapshot` | jsonb: design, config, print rules, asset hashes, parsed CSV rows |
| `snapshot_hash` | SHA-256 of canonical JSON (sorted keys) |
| `preview_paths` | jsonb watermarked preview locations |
| `status` | `pending` \| `approved` \| `changes_requested` \| `superseded` |
| `created_by` | FK `profiles.id` |
| `note` | Optional |
| `created_at` | UTC |

`snapshot` and `snapshot_hash` cannot change after insert. At most one approved proof per job: partial unique index on `job_id where status = 'approved'`. A new version marks earlier pending or approved rows `superseded`. Old versions stay viewable. Proof versions may exist while a job is still a quote; that does not change its stage.

### `proof_decisions`

Append-only. A trigger blocks update and delete.

| Column | Notes |
|---|---|
| `id` | PK |
| `proof_id` | FK `proofs.id` |
| `decision` | `approved` \| `changes_requested` \| `carried_over` |
| `decided_by` | FK `profiles.id` |
| `decided_at` | When |
| `comment` | Required for change requests |
| `snapshot_hash` | Hash at decision time |
| `ip` | Approver IP |
| `original_decision_id` | Set when `carried_over` (D-12) |
| `created_at` | UTC |

Staff never approve for a customer. Reorder writes `carried_over` and points at the original decision.

### `print_runs`

Admin-only. Created when approval and payment both exist.

| Column | Notes |
|---|---|
| `id` | PK |
| `job_id` | FK `jobs.id` |
| `proof_id` | FK `proofs.id` of the approved snapshot |
| `status` | `queued` \| `running` \| `ready` \| `failed` |
| `rows_total` | CSV rows, or 1 for a single design |
| `rows_done` | Progress |
| `lease_until` | Worker claim; atomic update so two workers cannot take the same run |
| `error` | Last failure |
| `created_at` | UTC |

The worker renders in batches of 25 rows. After the last batch, file counts must match rows before status becomes `ready`.

### `print_files`

Admin-only production output.

| Column | Notes |
|---|---|
| `id` | PK |
| `print_run_id` | FK `print_runs.id` |
| `row_no` | CSV row; null means the main file |
| `kind` | `pdf` \| `png` |
| `path` | `production` bucket |
| `filename` | `OrderID_ProductType_Date_Output` |
| `bytes` | Size |
| `sha256` | Content hash |
| `created_at` | UTC |

Fixed filenames with upsert make retries safe. Customers never receive these paths. The customer API may expose `files_status` only.

---

## Money and messages

### `payments`

| Column | Notes |
|---|---|
| `id` | PK |
| `order_id` | FK `orders.id` |
| `provider` | `razorpay` |
| `provider_order_id` | Unique |
| `provider_payment_id` | Unique |
| `amount_minor` | Must match the stored order total |
| `currency` | Must match the order |
| `status` | Provider status |
| `created_at` | UTC |

`markOrderPaid()` runs once however many times checkout verification and the webhook call it. It checks amount and currency.

### `webhook_events`

Idempotency log. Primary key `(provider, event_id)`. Repeat Razorpay events are ignored using `x-razorpay-event-id`.

| Column | Notes |
|---|---|
| `provider` | `razorpay` |
| `event_id` | Provider event id |
| `payload` | jsonb raw event |
| `processed_at` | When handled |
| `created_at` | UTC |

Customers have no policy on this table.

### `invoices`

| Column | Notes |
|---|---|
| `id` | PK |
| `order_id` | Unique FK `orders.id` |
| `invoice_number` | Unique; from a Postgres sequence |
| `issued_at` | Issue time |
| `data` | jsonb invoice snapshot |
| `pdf_path` | `invoices` bucket |
| `created_at` | UTC |

Invoice PDFs in test mode are marked "TEST MODE: not a valid tax invoice".

### `email_log`

| Column | Notes |
|---|---|
| `id` | PK |
| `to_email` | Recipient |
| `template` | Template name |
| `order_id` | Nullable FK `orders.id` |
| `job_id` | Nullable FK `jobs.id` |
| `dedupe_key` | Unique, for example `job:{id}:completed` |
| `status` | Send result |
| `error` | Failure text |
| `created_at` | UTC |

A failed email never fails the action that triggered it. Send after the transaction commits. Links open pages that need sign-in. Never attach or link print-ready files.

### `settings`

Key/value store. No customer policy.

| Column | Notes |
|---|---|
| `key` | PK, for example `currency`, `vat_rate_bp`, business details, account codes |
| `value` | jsonb |
| `created_at` | UTC |

Currency, VAT rate, business details, and accounting codes live here.

---

## Relationships

| From | To | Cardinality | Meaning |
|---|---|---|---|
| `auth.users` | `profiles` | 1:1 | Profile id is the auth user id |
| `accounts` | `account_members` | 1:N | Membership |
| `profiles` | `account_members` | 1:N | A user may later belong to more than one account |
| `divisions` | `products` | 1:N | Catalogue |
| `divisions` | `gallery_items` | 1:N | Gallery by family |
| `products` | `materials`, `product_options`, `price_tiers`, `templates` | 1:N | Configurable product |
| `accounts` | `orders` | 1:N | Cart and history; at most one draft |
| `orders` | `jobs` | 1:N | One payment, many production jobs |
| `orders` | `payments` | 1:N | Attempts; one successful paid path |
| `orders` | `invoices` | 1:1 | Issued when paid |
| `orders` | `orders` | N:0..1 | `reordered_from` |
| `jobs` | `job_events` | 1:N | Append-only timeline |
| `jobs` | `proofs` | 1:N | Versioned proofs |
| `proofs` | `proof_decisions` | 1:N | Who decided what, and when |
| `jobs` | `print_runs` | 1:N | Generation attempts |
| `print_runs` | `print_files` | 1:N | PDF/PNG, optional per CSV row |
| `jobs` | `assets` | 1:N | Uploads for that job |
| `accounts` | `saved_designs` | 1:N | Reorder library |
| `proofs` | `saved_designs` | 1:N | Optional source proof |

---

## Pipeline stages

`QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`

Stage is a column on `jobs`. All moves go through `advanceJob()` in a transaction with a row lock. Any other move returns 409.

| Move | Who | Condition |
|---|---|---|
| (new) → `quote` | System | Job saved with valid config and price |
| `quote` → `order` | System | Payment verified |
| `order` → `artwork` | System, or admin for uploads | Order is paid |
| `artwork` → `proof` | System or admin | A current proof version exists |
| `proof` → `artwork` | System | Customer requested changes |
| `proof` → `production` | Admin | Current proof approved **and** files `ready` |
| `production` → `completed` | Admin | None |

If the proof was approved before payment, the system moves `order → artwork → proof` in one transaction and logs each step.

`files_status`: `locked → generating → ready`, or `failed`.

`canUnlockFiles(job)` is true only when the latest proof is approved, its hash matches, and the order is paid. The worker and the download route both check it independently.

`archived_at` hides completed jobs from the active queue. They stay searchable, downloadable by admin, and reorderable.

---

## Database rules

- `proof_decisions` and `job_events` are append-only. A trigger blocks update and delete.
- `proofs.snapshot` and `snapshot_hash` cannot change after insert.
- At most one approved proof per job.
- One draft order per account (the cart).
- Order and invoice numbers come from Postgres sequences.
- Check constraints: quantity ≥ 1, money ≥ 0, discount between 0 and 9000 bp.
- Index `jobs(stage, created_at)`, `jobs(product_id)`, `orders(account_id)`, plus trigram indexes for order number and customer name search.

---

## RLS intent

Enforce access in three places: `proxy.ts` (session refresh and signed-out redirects; convenience, not security), `requireUser()` / `requireAdmin()` on every server page, action, and API route, and Postgres RLS on every table and storage bucket.

**Customers** read rows where they are a member of the owning account. They have **no** policy on `print_runs`, `print_files`, `webhook_events`, or `settings`.

**Admins** read and manage operational data, including production files once unlocked.

**Writes that change money, stage, or proofs** go through server services only, never direct client writes.

**Cross-customer access** returns 404, not 403, so ids are not confirmed to exist.

The customer API exposes a job's `files_status` label, never file paths.

The service-role key is only used in `src/server/`, which imports `server-only`. The service role still needs table `GRANT`s; apply `20261230160000_phase7_grants_reports.sql` or PostgREST returns `42501`.

---

## Storage buckets

Signed URLs last 5 minutes. Uploads and downloads go through Supabase signed URLs, not through Vercel API bodies (4.5 MB cap).

| Bucket | Access |
|---|---|
| `public-media` | Public read: gallery and template thumbnails |
| `artwork` | Private: account members and admins |
| `proofs` | Private: account members and admins |
| `invoices` | Private: account members and admins |
| `production` | Private: **admins only** |

Production objects follow:

```
production/
  DH26-00042/
    DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.pdf
    DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.png
    DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-1042.pdf
    DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-1042.png
```

`Date` is the proof approval date in the business time zone, so regenerating gives the same name.
