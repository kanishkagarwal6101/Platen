# SPEC: Web-to-print platform (Digital Heroes PRD, Level 2)

Build spec for the Digital Heroes selection assignment, PRD v1.0, March 2026.

**How to read it**

- **[PRD §n]** marks a requirement from the brief. Do not drop or weaken these.
- **[D-n]** marks a decision made because the brief is silent or contradicts itself. All of them are listed in section 2.
- Numbers for sizes, prices, bleed and similar are seed values we chose, unless marked [PRD]. They live in the database, never in code.
- If this file and the PRD disagree, the PRD wins.

---

## 1. What we are building

A transactional web-to-print platform for a print house with six divisions: labels & stickers, race & event numbers, MTB boards, stamps, trophies, and laser-cut work [PRD §1].

Customers configure, design, proof, pay, track and reorder online. Staff run every job from quote to production in one console. It should feel like a modern, Shopify-grade storefront, but produce real production files, not stop at an artwork upload.

**Out of scope:** subscriptions or recurring billing (the PRD forbids it), quote-request forms, live Xero API calls, corporate account screens, a mobile app, courier integration. Section 16 covers how the design leaves room for the ones the PRD wants later.

### The rule that shapes the architecture

A design is stored as JSON in millimetres. One shared function, `layoutDesign()`, turns it into positioned shapes. The browser preview, the proof, the print PDF and the print PNG all draw that same output. This is how we meet "what is approved matches what is printed" [PRD §6].

---

## 2. Ambiguities and decisions

Copy this table into `DECISIONS.md`. The PRD says that resolving ambiguity is part of the assessment.

| ID | What is unclear in the PRD | Decision | Why |
|---|---|---|---|
| D-1 | The pipeline starts at QUOTE (§11), but §5 says "no quote forms, no waiting" | A quote is a configured, instantly priced job that has not been paid for. The system creates it; nobody fills in a form | Satisfies both sections and shows staff unpaid jobs |
| D-2 | §1 says approve a proof, then pay. §11 puts ORDER before PROOF | In-browser designs: approve, then pay. Uploaded artwork: pay, staff check it, then approve. Print files need both approval and payment | Instant for designs we can validate, safe for files we can't fully validate |
| D-3 | §9 gives customers their orders' "files"; §10 says they never see production files | Customers get watermarked proofs, their own uploads and CSVs, and invoices. Print-ready files are admin only | §10 is explicit, so it wins |
| D-4 | §10 asks for the "Score / configuration of saved designs"; "score" is never defined | Show both: the saved configuration, and a print-readiness score out of 100 (section 7.6) | Covers either reading with something useful |
| D-5 | Contents says "eight outcomes"; §2 lists seven | Build the seven. Treat the print-file engine's CSV merge (§7) as the eighth | It is a required feature with no line of its own in §2 |
| D-6 | "MTB boards" is not defined | Mountain-bike race number boards that fix to handlebars with cable ties | Sits naturally beside race numbers and uses the same CSV merge |
| D-7 | "Stamps" is not defined | Rubber stamps: one colour, with a mirrored production file | A print house makes rubber stamps, and a stamp die must be mirrored |
| D-8 | Currency and VAT rate not given | INR and 20% VAT, both held in settings. Started as GBP; Razorpay refused the GBP test because the merchant accepts domestic Indian cards only | `SPEC.md` §9.4: refused GBP → INR and every rate/setup fee × 100 |
| D-9 | "Stripe or an equivalent" | Razorpay in test mode, behind a `PaymentProvider` interface | Stripe is invite-only for new accounts in India |
| D-10 | Delivery charges not mentioned | Delivery is included in the price; `delivery_minor` exists on orders and is 0 | "No surprises" at checkout |
| D-11 | §3 lets a visitor "initiate signup / first order" | Visitors can configure, price and design. Saving, uploading or paying needs an account, and the draft survives signup | Lowest friction without anonymous orders |
| D-12 | One-click reorder versus the approval gate | Reorder copies the approved snapshot as v1 of a new job and records a carried-over approval. It goes straight to payment | Artwork hash is identical, so the approval still holds. The gate is never skipped |
| D-13 | "Gallery of real work", but we have none | Gallery items are made with our own engine and labelled "Sample work" | Honest, and it demonstrates the engine |
| D-14 | Can one order hold several products? | Yes. An order has many jobs; the pipeline stage belongs to the job | Products are made on different machines at different speeds |
| D-15 | Colour standard not specified | PDFs use CMYK values converted by formula, with no ICC profile. Not claimed as PDF/X | Honest limit. An ICC step can be added in the renderer |

---

## 3. Stack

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

This follows the PRD's recommended stack [PRD §13].

**Tested before writing this spec:** opentype.js + pdf-lib + resvg produced a 210 × 148 mm race number with 3 mm bleed, correct TrimBox and BleedBox, outlined text with no font dependency, and a 2551 × 1819 px PNG at 300 dpi in about 0.5 seconds. pdfjs-dist and Vercel deployment were not tested, so Phase 0 covers them.

### Platform traps

| Trap | What to do |
|---|---|
| Next.js 16 renamed `middleware.ts` to `proxy.ts` | Use `proxy.ts`, exporting `proxy` |
| Supabase's built-in email only delivers to your project team, at about 2 per hour. A reviewer's signup email would never arrive | Set custom SMTP in Supabase **and** turn off "Confirm email", so signup works at once |
| Resend's `resend.dev` sender only delivers to your own address | Use a verified domain, or an SMTP provider that allows a verified single sender |
| Free Supabase projects pause after 1 week without activity | Daily Vercel cron that runs a small database query. Open the site every few days until you hear back |
| Free Supabase storage is 1 GB total, 50 MB per file | Cap uploads at 25 MB and CSVs at 500 rows |
| Vercel request and response bodies are capped at 4.5 MB | Upload and download through Supabase signed URLs, not through API routes |
| Vercel Hobby functions stop at 300 seconds | Process CSV rows in batches of 25 (section 8.4) |
| Native packages can break when bundled | Add resvg and napi-canvas to `serverExternalPackages`; include fonts through `outputFileTracingIncludes` |
| Razorpay needs international payments enabled for non-INR | Test on day one (section 9.4) |

### Folder structure

```
src/
  app/
    (public)/            home, products, gallery, calculator, auth pages
    (customer)/account/  customer dashboard
    (admin)/admin/       production console
    design/[jobId]/      designer
    api/v1/              JSON API, usable by a future mobile app
    api/webhooks/razorpay/
    api/internal/        print worker, keep-alive
  core/                  pure TypeScript: no React, Next or Supabase imports
    pricing/  layout/  fitting/  constraints/  preflight/  pipeline/  naming/  csv/
  server/                auth, repositories, services, rendering, payments, email, accounting
  components/            ui, configurator, designer, dashboard
supabase/
  migrations/  seed.sql
assets/fonts/
tests/  unit/  integration/  e2e/
docs/   SCHEMA.md
```

`core/` runs in both browser and server. That is what keeps the live price and the charged price identical, and the preview and print identical.

---

## 4. Roles and permissions [PRD §3]

| Action | Visitor | Customer | Admin |
|---|---|---|---|
| View products, gallery, calculator | Yes | Yes | Yes |
| Configure and design | Yes, local draft | Yes | Yes |
| Save, upload artwork, pay | Sent to signup | Own account | No, customers pay for themselves |
| Approve proof or request changes | No | Own jobs | No, so staff can never approve for a customer |
| Order history, reorder, invoices, saved designs | No | Own only | View all |
| Manage profile and settings | No | Own only | Own only |
| Manage users and orders | No | No | Yes |
| Move jobs through the pipeline | No | No | Yes |
| Download print-ready files | No | **Never** | Yes, once unlocked |
| Manage products, templates, gallery | No | No | Yes |
| Reports and accounting export | No | No | Yes |

**Enforce this in three places:**

1. `proxy.ts` refreshes the session and redirects people who are signed out. This is convenience, not security.
2. Every server page, action and API route calls `requireUser()` or `requireAdmin()`.
3. Postgres row-level security (RLS) on every table and storage bucket.

Rules:

- Customers cannot write `profiles.role` or `profiles.status`. Restrict this with column grants, not UI.
- An admin cannot remove their own admin role or disable themselves.
- The service-role key is only used in `src/server/`, which imports `server-only`.
- Requests for another customer's record return 404, not 403, so ids are not confirmed to exist.

---

## 5. Data model [PRD §13, §14, §15]

Conventions: `uuid` primary keys, `timestamptz` in UTC, money as integer minor units (pence), and `created_at` on every table. Explain every table in `docs/SCHEMA.md` with an ER diagram.

### 5.1 Tables

**People**

| Table | Columns |
|---|---|
| `profiles` | id (= auth.users.id), full_name, phone, role `customer\|admin`, status `active\|disabled` |
| `accounts` | id, name, type `personal\|business`, billing_address jsonb, vat_number |
| `account_members` | account_id, user_id, role `owner\|member`; PK (account_id, user_id) |

Signup creates one profile, one personal account and one membership, through a database trigger. Orders and designs belong to an **account**, so corporate ordering later means adding members, not changing the schema.

**Catalogue**

| Table | Columns |
|---|---|
| `divisions` | id, slug, name, code, description, sort_order, active |
| `products` | id, division_id, slug, name, config jsonb, config_version int, active |
| `materials` | id, product_id, name, rate_per_cm2, swatch, active |
| `product_options` | id, product_id, group_key, label, price_per_unit, is_default, active |
| `price_tiers` | id, product_id, min_qty, discount_bp; unique (product_id, min_qty) |
| `templates` | id, product_id, name, group_name, design jsonb, thumbnail_path, active |
| `gallery_items` | id, division_id, title, image_path, specs jsonb, is_sample, sort_order |

**Orders**

| Table | Columns |
|---|---|
| `orders` | id, order_number unique, account_id, placed_by, status `draft\|paid\|cancelled`, currency, net_minor, vat_minor, delivery_minor, gross_minor, billing jsonb, delivery jsonb, reordered_from, paid_at |
| `jobs` | id, order_id, job_no, product_id, config jsonb, quantity, price_snapshot jsonb, net_minor, vat_minor, gross_minor, artwork_source `designer\|upload`, working_design jsonb, stage, files_status, needs_staff_check, due_date, archived_at |
| `job_events` | id, job_id, actor_id (null = system), type, from_stage, to_stage, note, meta jsonb |
| `saved_designs` | id, account_id, product_id, name, config jsonb, design jsonb, readiness_score, source_proof_id, thumbnail_path |
| `assets` | id, account_id, job_id, kind `logo\|artwork\|csv`, path, mime, bytes, width_px, height_px, sha256 |

**Proofs and files**

| Table | Columns |
|---|---|
| `proofs` | id, job_id, version int, snapshot jsonb, snapshot_hash, preview_paths jsonb, status `pending\|approved\|changes_requested\|superseded`, created_by, note; unique (job_id, version) |
| `proof_decisions` | id, proof_id, decision `approved\|changes_requested\|carried_over`, decided_by, decided_at, comment, snapshot_hash, ip, original_decision_id |
| `print_runs` | id, job_id, proof_id, status `queued\|running\|ready\|failed`, rows_total, rows_done, lease_until, error |
| `print_files` | id, print_run_id, row_no (null = main file), kind `pdf\|png`, path, filename, bytes, sha256 |

**Money and messages**

| Table | Columns |
|---|---|
| `payments` | id, order_id, provider, provider_order_id unique, provider_payment_id unique, amount_minor, currency, status |
| `webhook_events` | provider, event_id, payload jsonb, processed_at; PK (provider, event_id) |
| `invoices` | id, order_id unique, invoice_number unique, issued_at, data jsonb, pdf_path |
| `email_log` | id, to_email, template, order_id, job_id, dedupe_key unique, status, error |
| `settings` | key, value jsonb (currency, VAT rate, business details, account codes) |

### 5.2 Rules enforced by the database

- `proof_decisions` and `job_events` are append-only. A trigger blocks update and delete.
- `proofs.snapshot` and `snapshot_hash` cannot change after insert.
- At most one approved proof per job: partial unique index on `job_id where status = 'approved'`.
- One draft order per account: partial unique index on `account_id where status = 'draft'`. This is the cart.
- Order and invoice numbers come from Postgres sequences.
- Check constraints: quantity ≥ 1, money ≥ 0, discount between 0 and 9000 bp.
- Index `jobs(stage, created_at)`, `jobs(product_id)`, `orders(account_id)`, plus trigram indexes for order number and customer name search.

### 5.3 RLS and storage

`is_admin()` and `is_member(account_id)` are `security definer` functions with a fixed `search_path`. Both also require `status = 'active'`.

- Customers read rows where they are a member. They have **no** policy on `print_runs`, `print_files`, `webhook_events` or `settings`.
- The customer API exposes a job's `files_status` label, never file paths.
- Money, stage and proof changes go through server services only, never direct client writes.

| Bucket | Access |
|---|---|
| `public-media` | Public read: gallery and template thumbnails |
| `artwork` | Private: account members and admins |
| `proofs` | Private: account members and admins |
| `invoices` | Private: account members and admins |
| `production` | Private: **admins only** |

Signed URLs last 5 minutes.

---

## 6. Catalogue, configuration and pricing

### 6.1 One product, many variants [PRD §4]

Each division starts with **one** flexible product row. Size, material, orientation and quantity are parameters. Never create a SKU per size.

```ts
type ProductConfig = {
  code: string;                       // 'RACE-NUMBERS', used in filenames
  size: { minW: number; maxW: number; minH: number; maxH: number;   // whole mm
          defaultW: number; defaultH: number;
          presets: { label: string; w: number; h: number }[] };
  shapes: ('rect' | 'rounded' | 'ellipse')[];
  orientation: boolean;               // the toggle swaps width and height
  quantity: { min: number; max: number };
  print: {
    bleedMm: number; safeMm: number; dpi: number;
    colourMode: 'cmyk' | 'mono';
    mirror: boolean;                  // stamps
    cutLine: boolean;                 // laser work and shaped labels
    keepouts: { anchor: 'tl' | 'tr' | 'bl' | 'br';
                dx: number; dy: number; w: number; h: number }[];  // mm from trim corner
  };
  variableData: boolean;
  setupFee: number;                   // minor units, per job
  baseRate: number;                   // 1/10000 of a minor unit, per item
};
```

Presets are shortcuts that fill in the size fields. They are not separate products.

### 6.2 Seed values

| Product | Size range (mm) | Default | Bleed | Safe | DPI | Colour | CSV | Special |
|---|---|---|---|---|---|---|---|---|
| Labels & stickers | 20–300 × 20–300 | 50 × 50 | 2 | 2 | 300 | CMYK | No | Rect, rounded, ellipse; cut line |
| Race & event numbers | 100–300 × 100–250 | 210 × 148 | 3 | 8 | 300 | CMYK | Yes | Four pin-hole keep-outs |
| MTB boards | 120–300 × 120–250 | 200 × 180 | 3 | 8 | 300 | CMYK | Yes | Cable-tie keep-outs |
| Stamps | 20–100 × 10–80 | 60 × 40 | 0 | 1 | 600 | Mono | No | Mirrored output |
| Trophies (plates) | 30–200 × 15–200 | 80 × 40 | 0 | 2 | 600 | Mono | Yes | Engraving |
| Laser-cut work | 30–600 × 30–400 | 150 × 100 | 0 | 3 | 300 | Mono | No | Cut line |

Quantity is 1–10,000, or 1–500 when a CSV is attached. Seed at least two materials and three templates per product.

### 6.3 Pricing engine [PRD §5]

A pure function, `priceJob(input)`, in `core/pricing`. The browser uses it for the live price; the server runs it again and stores the result. **The server never trusts a price sent by the browser.**

Rates are integers in 1/10000 of a penny, because label costs are fractions of a penny. Use `BigInt` for the calculation. No floating point.

```
areaMm2     = width × height                       (whole mm)
discountBp  = discount of the highest tier where min_qty ≤ quantity, else 0
numerator   = (baseRate × 100 + areaMm2 × materialRatePerCm2 + optionsRate × 100)
              × quantity × (10000 − discountBp)
lineNet     = roundHalfUp(numerator ÷ (100 × 10000 × 10000))
net         = lineNet + setupFee
vat         = roundHalfUp(net × vatRateBp ÷ 10000)
gross       = net + vat
```

- Discounts apply to print cost, not the setup fee.
- VAT is worked out per job; the order total is the sum of its jobs. This keeps invoice lines and totals in agreement.
- Unit price is `gross ÷ quantity`, for display only. Never multiply it back.

**Seed tiers for every product:** 100+ → 10%, 250+ → 15%, 500+ → 20%, 1,000+ → 30%. The 100-unit floor is the PRD's example.

**Required unit tests** (20% VAT, amounts in pence):

| Case | baseRate | rate/cm² | options | setup | Qty | Discount | Net | VAT | Gross |
|---|---|---|---|---|---|---|---|---|---|
| Label 50 × 50 | 40000 | 1600 | 0 | 500 | 1 | 0% | 508 | 102 | 610 |
| Label 50 × 50 | 40000 | 1600 | 0 | 500 | 99 | 0% | 1292 | 258 | 1550 |
| Label 50 × 50 | 40000 | 1600 | 0 | 500 | 100 | 10% | 1220 | 244 | 1464 |
| Label 50 × 50 | 40000 | 1600 | 0 | 500 | 1000 | 30% | 6100 | 1220 | 7320 |
| Race 210 × 148 | 250000 | 900 | 30000 | 0 | 99 | 0% | 5541 | 1108 | 6649 |
| Race 210 × 148 | 250000 | 900 | 30000 | 0 | 100 | 10% | 5037 | 1007 | 6044 |
| Race 210 × 148 | 250000 | 900 | 30000 | 0 | 500 | 20% | 22389 | 4478 | 26867 |
| Stamp 60 × 40 | 6000000 | 100000 | 0 | 0 | 1 | 0% | 840 | 168 | 1008 |

99 units cost more than 100, because of the tier jump. When the next tier is cheaper in total, show: "100 costs less than 99. Switch to 100?"

### 6.4 Configurator behaviour

- The price updates on every change with no network request and no button.
- Show the VAT-inclusive total, unit price, discount applied, and next tier. Net and VAT are one tap away.
- Out-of-range sizes show the allowed range beside the field. Do not silently change what the person typed.
- Configuration is kept in the URL query, so it can be shared and survives a refresh.
- If a price changed since the job was saved, checkout shows old and new and asks the customer to accept.

---

## 7. Web-to-print designer [PRD §6]

### 7.1 Design document

All geometry is in millimetres. The origin is the top-left of the **trim** area. Rotation is in degrees, clockwise, around the element's centre.

```ts
type Design = {
  schema: 1;
  trim: { w: number; h: number; shape: 'rect' | 'rounded' | 'ellipse'; radius?: number };
  background: { colour: string | null };        // always extends to the bleed edge
  elements: Element[];                           // array order is z-order
};
type Base = { id: string; name: string; x: number; y: number;
              w: number; h: number; rotation: number; locked?: boolean };
type TextElement = Base & {
  type: 'text'; text: string; field?: string;    // CSV column name
  fontId: string; colour: string; align: 'left' | 'centre' | 'right';
  fit: { minPt: number; maxPt: number; tracking: number; minTracking: number };  // tracking in em
};
type ImageElement = Base & { type: 'image'; assetId: string };
type ShapeElement = Base & { type: 'shape'; kind: 'rect' | 'ellipse' | 'line'; colour: string };
type Element = TextElement | ImageElement | ShapeElement;
```

Templates store positions as fractions (0–1) of the safe area. They are converted to millimetres when opened, so one template works at any size.

### 7.2 Required tools

Add and edit text, choose font and size, set colours, upload logos, and move, resize and rotate elements. Also undo/redo, duplicate, delete, layer order, snap to centre, zoom, and template switching.

- Fonts: at least 8 open-licence TTF families, used by both browser and server from the **same files**.
- Mono products offer black only and preview uploads as black and white.
- Logos: PNG, JPG, SVG. SVGs are sanitised on the server, then rasterised at 600 dpi for placement.
- Autosave 1 second after the last change, with a visible "Saved" state. Visitors autosave to local storage.
- On phones: full-width canvas, a bottom toolbar, one property panel at a time, and touch handles of at least 44 px.
- On desktop: arrow keys nudge 1 mm, or 10 mm with Shift. A layer list makes every element reachable by keyboard.

### 7.3 Print-area constraints

"Unprintable artwork cannot be created" is enforced twice.

**In the browser:** all four rotated corners of an element must stay inside the safe area and outside keep-outs. Dragging clamps to the edge. A resize or rotation that would break the rule stops at the last valid position. The area outside the safe zone is dimmed, with trim and bleed lines drawn.

**On the server:** `validateDesign()` runs the same check on every save and before every proof. An invalid design gets a 422 listing the element ids. Changing product size re-checks everything; elements that no longer fit are scaled to fit and the customer is told.

Shape tests: for `rect` and `rounded`, use corners against the inset rectangle (rounded also checks corner arcs). For `ellipse`, every corner must satisfy the ellipse equation of the safe area. Only the background may reach the bleed.

### 7.4 Per-placeholder fitting [PRD §4, §7]

`fitText()` in `core/fitting` uses real glyph widths from the font file. Kerning is off in both preview and print, so they match.

Let `A` = sum of glyph advances in em, `n` = character count, `t` = tracking in em, and `1 pt = 25.4/72 mm`. Width at size `s` is `s × (A + t × (n − 1))`.

1. Start at the smaller of `maxPt` and the size whose line height fits the box.
2. If it fits at normal tracking, stop.
3. Otherwise tighten tracking, no further than `minTracking`. If that fits, stop.
4. Otherwise set `s = boxWidth ÷ (A + minTracking × (n − 1))`.
5. If `s < minPt`, return `FIT_OVERFLOW`. Never clip, wrap or print it.

**Required test values.** Jost Bold, 180 × 80 mm box, minPt 60, maxPt 400, tracking 0, minTracking −0.04:

| Text | Expected (± 0.1 pt) |
|---|---|
| `7` | 156.94 pt, tracking 0 |
| `1042` | 156.94 pt, tracking 0 |
| `ALEXANDRA` | 86.83 pt, tracking −0.04 |
| `MAXIMILIANA-ROSE THE FOURTH OF KOLKATA` | FIT_OVERFLOW (would need 23.44 pt) |

If the font lacks a character, return `MISSING_GLYPH` and name it. Do not print an empty box.

### 7.5 Upload path

Accept PDF, SVG, AI and PNG, up to 25 MB [PRD §6].

1. The server issues a signed upload URL. The browser uploads directly to storage.
2. The server reads the file's real bytes to confirm its type. The extension is not trusted.
3. Checks: page count is 1, aspect ratio within 1% of trim or bleed size, effective resolution, not encrypted.
4. The server renders a preview and creates the proof.
5. `needs_staff_check` is set to true (D-2).

AI files: those saved with PDF compatibility start with `%PDF` and are handled as PDFs. Others are accepted and stored, and staff upload the proof manually. Tell the customer this clearly.

### 7.6 Print-readiness score (D-4)

Any blocker makes the score 0 and prevents a proof. Otherwise start at 100 and subtract.

| Check | Result |
|---|---|
| Element outside safe area or on a keep-out | Blocker |
| FIT_OVERFLOW or MISSING_GLYPH | Blocker |
| Image below 150 dpi at printed size | Blocker |
| Empty design | Blocker |
| Image between 150 dpi and the product's target dpi | −20 |
| Text below 6 pt | −15 |
| Text contrast against background below 3:1 | −15 |
| Unedited template placeholder text | −20 |

Show the reason next to every deduction, with a button that selects the element.

---

## 8. Print-file engine [PRD §7]

This is what the PRD says "separates a real web-to-print platform from a generic store". It gets the most care and the most tests.

### 8.1 Rendering path

```
proof.snapshot ──► layoutDesign() ──► draw list (mm) ──┬─► Konva     live preview
   + CSV row          core/layout                      ├─► SVG/resvg proof PNG, watermarked
                                                       ├─► pdf-lib   print PDF
                                                       └─► SVG/resvg print PNG
```

Text leaves `layoutDesign()` as outlined paths, so output never depends on installed fonts. Konva draws the same path data; it must not use its own text layout.

### 8.2 PDF and PNG output

- Page size = trim + bleed on each side. Set MediaBox and BleedBox to the full page, and TrimBox to the trim size.
- pdf-lib's origin is bottom-left; `drawSvgPath` is drawn from `y = pageHeight`.
- CMYK products use `cmyk()` colours; mono products use black only.
- `mirror: true` flips the whole page horizontally. The customer's proof stays readable, with a note that the production file is mirrored.
- `cutLine: true` adds a 0.1 mm magenta outline at trim, in the PDF only.
- PNG is trim + bleed at the product's dpi. Size = `round(mm ÷ 25.4 × dpi)`.
- Uploaded PDFs are embedded as vectors with `embedPdf`. SVG and PNG artwork is placed as an image.
- Images in design PDFs are embedded in RGB (known limit, listed in the README).

### 8.3 Naming [PRD §7]

Convention: `OrderID_ProductType_Date_Output`, grouped in order-based directories.

```
production/
  DH26-00042/
    DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.pdf
    DH26-00042_RACE-NUMBERS_20261230_J1-PRINT.png
    DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-1042.pdf
    DH26-00042_RACE-NUMBERS_20261230_J1-ROW-0001-1042.png
```

- `Date` is the proof approval date in the business time zone, so regenerating gives the same name.
- `J1` is the job number, because one order may hold two jobs of the same product type.
- `ROW-0001` is the CSV row; the suffix is the first mapped value, limited to `A–Z a–z 0–9 -` and 20 characters.
- Underscores only separate the four parts.

### 8.4 CSV variable-data merge

**Setup**

1. The customer marks text elements as fields, for example `number` and `name`. Race, MTB and trophy templates come with fields set.
2. They upload a CSV: UTF-8, header row, up to 500 rows and 1 MB. Offer a sample CSV built from the template's fields.
3. The **server** parses it and suggests column matches by name. The customer confirms them.
4. Every row goes through `fitText()`. Errors read: "Row 48, name: too long to print at the minimum size."
5. Any error blocks the proof. The customer fixes the CSV, or excludes the rows by explicit choice.
6. Quantity = included rows × copies per row. The price updates to match.

Keep every value as text so `007` stays `007`. Handle a byte-order mark, quoted commas, blank lines and Windows line endings. Warn on duplicate race numbers, but allow them.

**Proof:** a contact sheet with the first row, the last row, the row with the longest value in each field, plus a searchable viewer for any row.

**Generation**

1. Approval plus payment creates a `print_runs` row and calls the internal worker using `after()`.
2. The worker claims the run by setting `lease_until` in one atomic update, so two workers cannot both take it.
3. It renders 25 rows, uploads a PDF and PNG for each, updates `rows_done`, then calls itself for the next batch.
4. Fixed filenames with upsert make retries safe.
5. If a lease expires, the admin page's status polling restarts the run. A daily cron is the backstop. There is a manual Retry button.
6. After the last batch, count the files against the rows. Only then set `ready`.

For CSV jobs, the main `J1-PRINT.pdf` contains all rows as pages, unless it would exceed 50 MB; then split it into numbered parts.

"Download all" streams a ZIP from the server. Single files use signed URLs. The worker route requires `INTERNAL_SECRET`.

---

## 9. Orders, proofs and payment

### 9.1 Pipeline [PRD §11]

`QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`

| Move | Who | Condition |
|---|---|---|
| (new) → quote | System | Job saved with valid config and price |
| quote → order | System | Payment verified |
| order → artwork | System, or admin for uploads | Order is paid |
| artwork → proof | System or admin | A current proof version exists |
| proof → artwork | System | Customer requested changes |
| proof → production | Admin | Current proof approved **and** files `ready` |
| production → completed | Admin | None |

- All moves go through one function, `advanceJob()`, in a transaction with a row lock. It writes a `job_events` row and queues the email. Any other move returns 409.
- If the proof was approved before payment, the system moves order → artwork → proof in one transaction and logs each step.
- Proof versions can exist while a job is still a quote. That does not change its stage.
- Size, material and quantity are frozen after payment. Only artwork can change. A CSV may be replaced only with the same number of rows.
- Completed jobs are retained and never deleted. `archived_at` hides them from the active queue; they stay searchable and reorderable.

`files_status`: `locked → generating → ready`, or `failed`.

### 9.2 Proof versions [PRD §8]

1. Submitting artwork creates v1. The snapshot holds the design, config, product print rules, asset hashes and parsed CSV rows.
2. `snapshot_hash` = SHA-256 of the canonical JSON (sorted keys).
3. The customer views the proof with trim, bleed and safe-area toggles, a "PROOF" watermark, and a size in mm.
4. **Approve:** they tick "I have checked spelling, numbers and layout". The server confirms this is the latest version and the hash matches, then records who, which version, when, and IP address.
5. **Request changes:** a comment is required. The job returns to artwork, and the customer or an admin makes the next version.
6. A new version marks earlier pending or approved ones `superseded`. They stay viewable forever.
7. Print files are generated **only from the approved snapshot**, never from the working design.

**The gate:** `canUnlockFiles(job)` is true only when the latest proof is approved, its hash matches, and the order is paid. The worker and the download route both check it independently.

If two people act at once, for example approving v1 while staff issue v2, the late action gets 409 and "A newer version is ready."

An admin may reopen a proof before production starts, with a reason. This marks existing files superseded and locks the job again.

### 9.3 Checkout

1. Cart shows each job's preview, configuration, proof status and price.
2. Designer jobs must be approved to be paid for. Upload jobs may be paid for before approval, with a clear note.
3. Collect name, billing and delivery address.
4. The server re-prices everything, then creates the Razorpay order using the stored total.
5. The browser opens Razorpay Checkout. Card details never touch our server.
6. On success the browser posts the ids and signature. The server verifies HMAC-SHA256 of `order_id|payment_id` with the key secret.
7. The webhook (`order.paid`, `payment.captured`, `payment.failed`) is verified against the **raw** body with the webhook secret.
8. Steps 6 and 7 both call `markOrderPaid()`, which runs only once however many times it is called. It checks amount and currency, moves jobs on, issues the invoice number and queues emails.

Rules:

- Ignore repeat webhooks using `x-razorpay-event-id`. Also protect by order state, because events can arrive twice or out of order.
- Reply to webhooks within 5 seconds and do slow work afterwards.
- A failed or closed payment leaves the cart intact with a Try again button.
- If the browser closes after paying, the webhook still completes the order. The order page can also ask Razorpay directly.
- An order being paid for is locked against edits. Unlock it on failure or after 15 minutes, once Razorpay confirms that no payment was made.

### 9.4 Currency check, do this first

In Phase 0, create one GBP test order and pay it with a test card.

- **It works:** keep GBP.
- **It is refused:** set currency to INR and load the INR price seed, which is every rate and setup fee × 100. The formula does not change. Record the reason in `DECISIONS.md`.

Never show one currency and charge another.

### 9.5 Accounting-ready records [PRD §5, §14]

- `AccountingExporter` interface with a CSV implementation now and a Xero API one later.
- Admin exports paid orders for a date range, one line per job: ContactName, EmailAddress, InvoiceNumber, Reference, InvoiceDate, DueDate, Description, Quantity, UnitAmount, AccountCode, TaxType, Currency.
- Export Quantity as 1 and UnitAmount as the job's net total, with the real quantity in the description. Rounded unit prices would not add back up to the total.
- Match headers exactly against the template downloaded from Xero. They must not be edited.
- Guard against spreadsheet formula injection: prefix cells starting with `=`, `+`, `-` or `@`.

---

## 10. Customer dashboard [PRD §9, §10]

| PRD module | What it shows |
|---|---|
| Account & profile status | Name, email, phone, addresses, account status, member since; editable |
| Order history with current status | Every order, with a six-step tracker per job, and D-3 files |
| Score / configuration of saved designs | Thumbnail, size, material, options, score out of 100 with reasons |
| Active proofs and version state | Proofs needing action first, then version history with who approved what and when |
| One-click reorder | Button on each past job and saved design |
| Downloadable invoices / receipts | PDF per paid order |

The home view answers "what needs me now?": proofs to approve come first, then jobs in progress.

**Saved designs:** approving a proof saves the artwork to the account automatically. The customer can rename, reuse or delete it.

**Reorder flow:** press Reorder → new job from the approved snapshot → current price → carried-over approval (D-12) → checkout.

- If the price changed, show both prices at checkout.
- If the size or material is no longer offered, open the configurator with the artwork loaded and say what changed.
- Editing the artwork creates v2, which needs a new approval.
- Changing quantity is allowed. CSV jobs keep their rows, with an option to upload a new CSV.

**Invoice PDF:** business details, invoice number and date, customer and billing address, a line per job, net, VAT rate and amount, gross, and payment reference. Mark it "TEST MODE: not a valid tax invoice".

---

## 11. Production dashboard [PRD §11, §3]

| Screen | Requirements |
|---|---|
| Queue | Board by stage on desktop, list on mobile. Search by order number or customer; filter by status, customer, date range and product type. Filters live in the URL. Paginated on the server |
| Job detail | Config, artwork, CSV, all proof versions with decisions, files, customer, payment, full event timeline |
| Files | Ready indicator on **every** job: Locked, Generating 125/500, Ready, or Failed. Says why if locked. Download PDF, PNG, per-row files or ZIP |
| Advance | One button naming the next stage. If blocked, it is disabled and says why |
| Proof tools | Check uploads, replace artwork, issue a new version, reopen with a reason |
| Reports | Orders, revenue (net and gross) and throughput by product family for a date range. Average days per stage. Accounting CSV |
| Archive | Completed jobs, searchable, with files still downloadable |
| Users | Search, view orders, change role, disable or enable |
| Products & templates | Edit config, materials, options, tiers and activity through forms. Create templates using the designer. Manage gallery |

Reports count paid orders only, use `paid_at`, and are calculated in SQL. Product edits raise `config_version` and never alter existing jobs, which use their own snapshot.

---

## 12. Email notifications [PRD §13]

| Trigger | To |
|---|---|
| Order paid, with invoice link | Customer |
| New order | Admin |
| Proof ready for approval | Customer |
| Proof approved | Customer |
| Changes requested | Admin |
| Production started | Customer |
| Job completed | Customer |
| Print run failed | Admin |

- A failed email never fails the action that triggered it. Send after the transaction commits and record it in `email_log`.
- `dedupe_key` (for example `job:{id}:completed`) stops duplicates.
- Links open pages that need sign-in. Never attach or link print-ready files.

---

## 13. UI and UX [PRD §12]

"Boutique industrial": clean, technical and fast, but warm enough for makers. Mobile-first. It must not look like a generic print store.

### 13.1 Direction

The visual idea is **the printer's setup sheet**. Dimension lines, crop marks and spec labels carry the identity because they show real information. When a customer changes the size, the dimension lines on the preview move with it.

| Token | Value | Use |
|---|---|---|
| `--base` | `#EEF0EF` | Page background, cool concrete grey |
| `--surface` | `#FFFFFF` | Panels, designer canvas |
| `--ink` | `#16191A` | Text; 15.4:1 on base |
| `--muted` | `#566063` | Secondary text; 5.6:1 on base |
| `--accent` | `#BF3608` | Every call to action and nothing decorative; 5.6:1 with white text |
| `--ok` | `#1F6B4A` | Ready, approved |
| `--warn` | `#8A5A00` | Waiting |
| `--danger` | `#B3261E` | Errors, failed. Always with an icon and text, as it is close to the accent |

- **Headings:** Jost, a geometric sans. **Body and specs:** IBM Plex Sans with tabular figures, readable at 14–16 px on a phone.
- Corners 2–4 px. Borders instead of shadows. No gradients, no stock photos of smiling teams.

### 13.2 Required surfaces

- **Product hub:** six tiles of equal weight that serve as navigation. Each has a sample from our engine, its size range and a "from" price.
- **Instant-price calculator:** on the home page and every product page. Works fully without signing in.
- **Gallery:** organised by product family. Each item shows its specs and a "Make one like this" button that opens the configurator with those settings.

### 13.3 Motion

- 150–250 ms ease-out transitions. The price rolls to its new value and dimension lines glide as size changes.
- Approving a proof gets the one bigger moment: a stamp-style "Approved v2" mark.
- Honour `prefers-reduced-motion`. Motion never delays input.

### 13.4 Pages

| Route | Page |
|---|---|
| `/` | Hub, calculator, gallery highlights |
| `/products/[slug]` | Configurator |
| `/calculator`, `/gallery` | Full calculator, gallery |
| `/login`, `/signup`, `/reset-password` | Auth |
| `/design/[jobId]`, `/design/draft` | Designer, signed-in and visitor |
| `/proofs/[proofId]` | Review and approve |
| `/cart`, `/checkout`, `/orders/[id]` | Purchase and tracking |
| `/account/*` | Dashboard, orders, designs, proofs, invoices, settings |
| `/admin/*` | Queue, jobs, reports, archive, users, products, templates, gallery |

### 13.5 States, accessibility and speed

- Every data view has loading, empty, error and success states. Empty states offer the next action.
- Errors say what happened and how to fix it, and keep what the person entered.
- WCAG 2.2 AA: keyboard access, visible focus, labels, announced price changes, and status never shown by colour alone.
- Check at 360, 768, 1024 and 1440 px, with no horizontal scrolling.
- Targets on mobile: Lighthouse performance ≥ 90 on public pages, LCP < 2.5 s, CLS < 0.1. Konva must not load on public pages.

---

## 14. API and security

### 14.1 API

JSON under `/api/v1`. Accepts the Supabase session cookie or a bearer token, so a mobile app can use it later. Zod validates every input. Errors use one shape: `{ "error": { "code": "FIT_OVERFLOW", "message": "…", "details": [] } }`.

| Method and path | Purpose |
|---|---|
| `GET /products`, `GET /products/:slug` | Catalogue |
| `POST /price` | Server price check |
| `POST /jobs`, `PATCH /jobs/:id`, `DELETE /jobs/:id` | Create, edit, remove quote jobs |
| `POST /uploads` | Signed upload URL |
| `POST /jobs/:id/csv` | Parse, map and validate rows |
| `POST /jobs/:id/proofs` | Create the next version |
| `POST /proofs/:id/approve`, `POST /proofs/:id/request-changes` | Decide |
| `POST /checkout`, `POST /checkout/verify` | Pay |
| `GET /orders`, `GET /orders/:id`, `POST /jobs/:id/reorder` | History, reorder |
| `GET /orders/:id/invoice` | Signed URL |
| `GET, POST, DELETE /designs` | Saved designs |
| `GET /admin/jobs`, `POST /admin/jobs/:id/advance` | Queue |
| `GET /admin/jobs/:id/files`, `POST /admin/print-runs/:id/retry` | Files |
| `GET /admin/reports`, `GET /admin/export/accounting` | Reports |
| `/admin/users`, `/admin/products`, `/admin/templates` | Management |

### 14.2 Security checklist

- HTTPS only (Vercel default) with HSTS; secure, HTTP-only cookies [PRD §13].
- Password minimum 10 characters. Login errors do not reveal whether an email exists.
- Rate limit login, price, upload and CSV routes.
- Sanitise SVG: remove scripts, event handlers, external references and `foreignObject`. Never show a customer SVG inline.
- Limit decoded image pixels as well as file size.
- Storage paths use generated ids, never user filenames.
- No secret has a `NEXT_PUBLIC_` prefix. Run a secret scan before submitting.

### 14.3 Environment variables

Commit `.env.example` with names only. Never commit values [PRD §15].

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

## 15. Testing [PRD §16]

| PRD checklist item | Proof that it works |
|---|---|
| Signup & login | E2E: visitor designs, signs up, and finds the draft in their account |
| Product configuration & live pricing | E2E: change size, material, quantity; price updates; server price is identical |
| Volume-discount calculation | Unit: the full table in 6.3, plus 99/100, 249/250, 499/500, 999/1000 |
| Designer print-area constraints | Unit: rotated corners, ellipse, keep-outs. API: an out-of-area design gets 422 |
| Proof versioning & approval gate | Integration: v1 → changes → v2 → approve. File requests are refused at every earlier step |
| Print-file & CSV merge output | Read the PDF back: page size, TrimBox, BleedBox. PNG pixel size. 500 rows make 500 PDFs and 500 PNGs. `007` survives |
| Reorder flow | E2E: same snapshot hash, current price, approval logged as carried over |
| Admin pipeline & file download | E2E: move a job to completed. Integration: every illegal move gets 409 |
| Responsive | Playwright at 360, 768 and 1440 px |
| Error handling & edge cases | The list below |

**Permission tests:** customer B requests each of customer A's orders, proofs, invoices and storage paths, and gets nothing. A customer requests each admin route and production file, and gets nothing. Test against Supabase directly as well as through the API.

**Preview matches print:** render the same design as a proof PNG and from the print PDF, then compare. Fail above 1% pixel difference, ignoring watermark and colour.

**Edge cases to handle**

- Payment succeeds but the browser closes; the same webhook arrives three times; a wrong amount arrives
- Session expires in the designer; same design open in two tabs (second save gets 409)
- CSV with no header, a missing column, 501 rows, emoji, or an empty value
- Encrypted, multi-page or wrongly renamed uploads
- Product retired while it is in a cart
- Print worker dies halfway through a run

---

## 16. Scalability [PRD §14]

| Requirement | How the design supports it |
|---|---|
| New divisions and template groups without rework | Insert a division, product, materials, tiers and templates. **Test:** add a seventh division, "Banners", by seed alone and take it through configure → print file with no code change |
| Corporate / multi-account ordering | Orders belong to `accounts`, with `account_members` already in place |
| Future mobile app | Versioned JSON API, bearer tokens, and business rules in `core/` with no web dependency |
| Full Xero API later | `AccountingExporter` interface, stable invoice numbers, account and tax codes in settings |

---

## 17. Build plan for Cursor

Build in order. Each phase ends with passing tests and a commit. Do not start a phase while the previous one is failing.

| Phase | Build | Done when |
|---|---|---|
| 0. Prove the risks | Repo, new Vercel account, new Supabase project. A deployed route that outputs a PDF and PNG; a rendered PDF upload; one Razorpay GBP test payment; one email to an outside address | All four work **on the live URL**, not just locally |
| 1. Foundations | Migrations, RLS, seed, auth, roles, app shells, tokens | Permission tests pass |
| 2. Catalogue & pricing | `priceJob`, configurator, calculator, hub | Every row in 6.3 passes |
| 3. Layout & print engine | `fitText`, `layoutDesign`, PDF/PNG renderers, naming | 7.4 values and PDF box tests pass |
| 4. Designer & uploads | Konva editor, constraints, templates, upload path, score | Invalid designs are refused in browser and API |
| 5. Proofs & checkout | Versions, approval, payment, webhook, invoice, pipeline | Full customer journey works; repeat webhook is harmless |
| 6. CSV merge | Parse, map, validate, worker, ZIP | A 500-row run finishes on Vercel |
| 7. Dashboards | Customer modules, reorder, admin console, reports, export | Every row in sections 10 and 11 exists |
| 8. Polish & ship | Gallery, motion, emails, states, accessibility, docs | Section 15 is green on the live site |

**If time runs short**, cut in this order: layer list extras, average days per stage, gallery management screen (seed it instead), template creation screen (seed it instead, and say so). Never cut the approval gate, permission tests, CSV merge, or print-file accuracy.

### Prompt for each phase

> Read `SPEC.md`. Implement Phase N only. First list the files you will create or change and any part of the spec that is unclear. Then write the tests named in "Done when", then the code to pass them. Do not add features from later phases. At the end, list which [PRD] and [D-n] items are now covered and anything left incomplete.

### `.cursor/rules/project.mdc`

```
---
description: Project rules
alwaysApply: true
---
- SPEC.md is the source of truth. Ask before departing from it.
- TypeScript strict. No `any`. Validate every external input with Zod.
- Money is integer minor units. Geometry is millimetres. Never mix units; suffix names (Mm, Pt, Px, Minor).
- src/core is pure: no React, Next.js, Supabase or I/O.
- Never trust a price, role, stage or approval sent by the client.
- Change job stage only through advanceJob(). Create print files only from an approved proof snapshot.
- Every new table needs RLS policies and a permission test in the same change.
- Never weaken, skip or delete a failing test to make it pass.
- Comment why, not what. Record new assumptions in DECISIONS.md.
- Never commit secrets.
```

Review each phase's code before moving on. The PRD says to be ready to defend your decisions, so you need to be able to explain pricing, the approval gate, RLS and the renderer without notes.

---

## 18. Submission checklist [PRD §15]

- [ ] Live public URL on a **new** Vercel account
- [ ] **New** Supabase project, with migrations and seed in the repo
- [ ] Customer test login, with orders in several stages, an active proof, a saved design and an invoice
- [ ] Admin test login, with a populated queue, a ready 50-row CSV job, and report data
- [ ] README: setup, architecture, test logins, test payment details, known limits
- [ ] `docs/SCHEMA.md` and `DECISIONS.md`
- [ ] `.env.example` committed; no secrets anywhere in git history
- [ ] Fresh signup, payment and CSV download tested on the live site from a phone and a private window
- [ ] Repo access confirmed for reviewers
- [ ] Email to hr@digitalheroes.co.in with the URL, repo, both logins and a five-step tour

Create the test logins just for this submission and keep passwords out of the repo. Send them in the email.

---

## 19. PRD coverage

| PRD section | Covered in |
|---|---|
| §1 Overview | 1 |
| §2 Objectives | 6, 7, 8, 9, 10, 11, 13 |
| §3 User roles | 4 |
| §4 Catalogue & configuration | 6.1, 6.2, 7.4 |
| §5 Pricing & checkout | 6.3, 9.3, 9.5 |
| §6 Designer | 7 |
| §7 Print-file engine | 8 |
| §8 Proof & version control | 9.2 |
| §9 Accounts & reorder | 4, 10 |
| §10 Customer dashboard | 10 |
| §11 Production dashboard | 9.1, 11 |
| §12 UI / UX | 13 |
| §13 Technical requirements | 3, 12, 13.5, 14 |
| §14 Scalability | 16 |
| §15 Deliverables | 18 |
| §16 Evaluation & testing | 15 |

**Platform facts checked 30 December 2026:** [Stripe in India](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india), [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [Supabase limits](https://supabase.com/pricing), [Resend sender limits](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain), [Vercel function limits](https://vercel.com/docs/functions/limitations), [Next.js 16](https://nextjs.org/blog/next-16), [Razorpay webhooks](https://razorpay.com/docs/webhooks/validate-test), [Razorpay international payments](https://razorpay.com/docs/payments/international-payments/faqs.md).
