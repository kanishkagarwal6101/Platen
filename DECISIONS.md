# Decisions

This file records how ambiguities in the Digital Heroes PRD (Level 2, v1.0, March 2026) were resolved. The PRD says that identifying and resolving ambiguity is part of the assessment, and that where the brief is silent a reasonable decision should be made, documented, and defended.

`SPEC.md` is the build spec. If this file, `SPEC.md`, and the PRD disagree, the PRD wins. New assumptions made during the build belong here.

Sizes, prices, bleed, and similar numbers in the spec are seed values unless marked `[PRD]`. They live in the database, never in code.

---

## Decision table

Copied and adapted from `SPEC.md` §2.

| ID | What is unclear in the PRD | Decision | Why |
|---|---|---|---|
| D-1 | The pipeline starts at QUOTE (§11), but §5 says "no quote forms, no waiting" | A quote is a configured, instantly priced job that has not been paid for. The system creates it; nobody fills in a form | Satisfies both sections and shows staff unpaid jobs |
| D-2 | §1 says approve a proof, then pay. §11 puts ORDER before PROOF | In-browser designs: approve, then pay. Uploaded artwork: pay, staff check it, then approve. Print files need both approval and payment | Instant for designs we can validate, safe for files we can't fully validate |
| D-3 | §9 gives customers their orders' "files"; §10 says they never see production files | Customers get watermarked proofs, their own uploads and CSVs, and invoices. Print-ready files are admin only | §10 is explicit, so it wins |
| D-4 | §10 asks for the "Score / configuration of saved designs"; "score" is never defined | Show both: the saved configuration, and a print-readiness score out of 100 (`SPEC.md` §7.6) | Covers either reading with something useful |
| D-5 | Contents says "eight outcomes"; §2 lists seven | Build the seven. Treat the print-file engine's CSV merge (§7) as the eighth | It is a required feature with no line of its own in §2 |
| D-6 | "MTB boards" is not defined | Mountain-bike race number boards that fix to handlebars with cable ties | Sits naturally beside race numbers and uses the same CSV merge |
| D-7 | "Stamps" is not defined | Rubber stamps: one colour, with a mirrored production file | A print house makes rubber stamps, and a stamp die must be mirrored |
| D-8 | Currency and VAT rate not given | GBP and 20% VAT, both held in settings | "VAT" and "Xero" suggest a UK-style business. See `SPEC.md` §9.4 for the INR fallback |
| D-9 | "Stripe or an equivalent" | Razorpay in test mode, behind a `PaymentProvider` interface | Stripe is invite-only for new accounts in India |
| D-10 | Delivery charges not mentioned | Delivery is included in the price; `delivery_minor` exists on orders and is 0 | "No surprises" at checkout |
| D-11 | §3 lets a visitor "initiate signup / first order" | Visitors can configure, price and design. Saving, uploading or paying needs an account, and the draft survives signup | Lowest friction without anonymous orders |
| D-12 | One-click reorder versus the approval gate | Reorder copies the approved snapshot as v1 of a new job and records a carried-over approval. It goes straight to payment | Artwork hash is identical, so the approval still holds. The gate is never skipped |
| D-13 | "Gallery of real work", but we have none | Gallery items are made with our own engine and labelled "Sample work" | Honest, and it demonstrates the engine |
| D-14 | Can one order hold several products? | Yes. An order has many jobs; the pipeline stage belongs to the job | Products are made on different machines at different speeds |
| D-15 | Colour standard not specified | PDFs use CMYK values converted by formula, with no ICC profile. Not claimed as PDF/X | Honest limit. An ICC step can be added in the renderer |
| D-16 | Seed rates, keep-outs, and option prices beyond the §6.3 worked examples | First material rates match §6.3 where given. Other products get two materials, two options, and keep-out rectangles sized for pin holes and cable ties. Race “Safety pins” is 30000 so the §6.3 race rows can be reproduced | Catalogue numbers must live in the database. Phase 2 pricing tests need the §6.3 inputs to exist as seed rows |
| D-17 | Storage object paths are not fully specified beyond production filenames | Private objects live under `{account_id}/…`. Production objects live under `{order_number}/…`. Signed URLs last 5 minutes | RLS can test membership from the first path folder without trusting a user filename |
| D-18 | Catalogue and VAT when Supabase is not configured, and how the server reads `settings` | If the public Supabase URL and key are missing, the storefront uses a local copy of `supabase/seed.sql`. VAT and currency come from `settings` through the service role when the secret key exists; otherwise the seed defaults (GBP, 20%) apply | Visitors must still configure and price (D-11). Customers have no RLS policy on `settings`. The database remains the source of truth once a project is connected |
| D-19 | `fitText` “line height” is not numbered in the spec | Line height is `(ascender − descender) / unitsPerEm` from the TTF. Text is vertically centred in its box | This is the metric that yields the §7.4 Jost Bold golden start size of 156.94 pt in an 80 mm box |
| D-20 | Business time zone for production filenames is not named | Approval dates in filenames use `Europe/London` | D-8 treats the shop as UK-style. Regenerating a file must keep the same date stamp |
| D-21 | Shape element `kind: 'line'` does not say which edge of the box is the line | The line is the horizontal midline of the element box, then rotated around the centre | The box is the hit area; a diagonal would surprise anyone who sized a rule |
| D-22 | SPEC §7.3 tests keep-outs by element corners, but a large box can cover a pin hole without putting a corner inside it | Keep-out checks also reject overlap between the rotated element and the keep-out rectangle | Pin holes and cable-tie slots must stay clear of ink, not only of corners |
| D-23 | Template `radius` in seed JSON is stored on a 1 × 1 trim | Treat that radius as a fraction of `min(trim.w, trim.h)` when converting to millimetres | One rounded template can open at any product size |
| D-24 | Contrast needs a background colour; some templates store `background.colour` as null | Score contrast against `#FFFFFF` when the background is null | Unprinted stock is previewed as white unless a fill is chosen |
| D-25 | Uploads when Supabase is not configured | Preview locally and return `stored: false`. Do not report a successful store | Visitors and reviewers can still inspect a file without pretending Storage exists |
| D-26 | Catalogue when Supabase keys exist but migrations have not been applied | If PostgREST reports a missing table (`PGRST205` / `42P01`), catalogue and templates fall back to the seed copy. Other query errors still fail | A connected project without schema should not blank the storefront. After migrations exist, the database remains the source of truth |
| D-27 | Accounting CSV due date is not specified | Due date equals the invoice date | The brief does not give payment terms. Matching dates keeps the export honest |
| D-28 | Proof review without a saved job | `/proofs/preview` renders a watermarked PNG from the local draft. It does not create a version or record an approval | Reviewers can exercise the proof UI before Supabase schema is applied |

---

## D-1 — Quote without a quote form

**Ambiguity.** PRD §11 starts the production pipeline at `QUOTE`. PRD §5 says the platform is transactional: "no quote forms, no waiting."

**Decision.** A quote is a job the system creates when a customer saves a valid configuration and price. It is unpaid. There is no quote-request form, no staff pricing step, and no waiting for a human to reply.

**Why.** Both PRD sections can be true at once. Staff still see unpaid work in the queue. Customers still get an instant price.

---

## D-2 — Approve-then-pay versus ORDER before PROOF

**Ambiguity.** PRD §1 tells the customer to design or upload, approve a proof, then pay. PRD §11 lists the pipeline as `QUOTE → ORDER → ARTWORK → PROOF → PRODUCTION → COMPLETED`, which puts payment (ORDER) before proof.

**Decision.**

- In-browser designs: the customer approves the proof, then pays. After payment the system can move `order → artwork → proof` in one transaction, because approval already exists.
- Uploaded artwork: the customer may pay before approval. Staff check the file, then the proof is approved.
- Print-ready files unlock only when the current proof is approved **and** the order is paid.

**Why.** Designs the engine can validate can be instant. Uploaded files cannot be fully validated by the customer alone, so staff check them after payment. The approval gate in PRD §8 still holds: files stay locked until approval.

---

## D-3 — Customer "files" versus production files

**Ambiguity.** PRD §9 says the customer can access every past order, its status, and its files. PRD §10 says the customer never sees production files.

**Decision.** Customers receive watermarked proofs, their own uploads and CSVs, and invoices. Print-ready PDFs, PNGs, per-row CSV artwork, and the `production` storage bucket are admin only.

**Why.** PRD §10 is explicit about production files, so it wins. PRD §9 still holds for the files a customer is allowed to see.

---

## D-4 — Undefined "score" on saved designs

**Ambiguity.** PRD §10 requires a module for "Score / configuration of saved designs." The word "score" is never defined.

**Decision.** The dashboard shows both the saved configuration and a print-readiness score out of 100, with the reason for every deduction (`SPEC.md` §7.6).

**Why.** Either reading of the PRD is covered. The score is useful: blockers prevent a proof, and weaker issues lower the number without blocking.

---

## D-5 — Eight outcomes versus seven listed

**Ambiguity.** The PRD contents page says "The eight outcomes you must deliver." PRD §2 lists seven: pricing engine, web-to-print designer, flexible product logic, print-file output, accounts and reorder, production dashboard, and outstanding UI/UX.

**Decision.** Build the seven listed outcomes. Treat the print-file engine's CSV variable-data merge (PRD §7) as the eighth.

**Why.** CSV merge is a required production feature with no line of its own in §2. Counting it as the eighth outcome matches the contents page without inventing a feature the PRD does not ask for.

---

## D-6 — Undefined MTB boards

**Ambiguity.** PRD §1 and §4 name "MTB boards" as a division and never define the product.

**Decision.** MTB boards are mountain-bike race number boards that fix to handlebars with cable ties.

**Why.** They sit beside race and event numbers, share the same CSV merge, and need keep-outs for the cable-tie holes.

---

## D-7 — Undefined stamps

**Ambiguity.** PRD §1 and §4 name "stamps" as a division and never define the product.

**Decision.** Stamps are rubber stamps: one colour (mono), with a mirrored production file. The customer's proof stays readable and notes that the production file is mirrored.

**Why.** A print house in this brief makes rubber stamps. A stamp die must be mirrored so the impression reads correctly.

---

## D-8 — Currency and VAT rate

**Ambiguity.** PRD §5 requires VAT-inclusive totals and a Xero-ready export. It does not name a currency or a VAT rate.

**Decision.** Default to GBP and 20% VAT. Both values live in `settings`, not in code. Money is stored as integer minor units.

**Why.** "VAT" and "Xero" suggest a UK-style business. Holding the values in settings lets Phase 0 switch currency without a formula change.

**Open until Phase 0.** Whether Razorpay test mode will accept a GBP payment is not settled yet. See [Remaining open items](#remaining-open-items).

---

## D-9 — Stripe or an equivalent

**Ambiguity.** PRD §5 asks for "Stripe or an equivalent PCI-compliant provider via an integrated checkout."

**Decision.** Use Razorpay in test mode, behind a `PaymentProvider` interface. Card details never touch this server. Checkout uses Razorpay Checkout; the server verifies the payment signature and the webhook HMAC.

**Why Razorpay over Stripe.**

- The PRD allows an equivalent PCI-compliant provider.
- Stripe accounts are invite-only for new accounts in India ([Stripe support](https://support.stripe.com/questions/stripe-accounts-are-invite-only-in-india), checked 30 December 2026). A trainee selection build cannot depend on an invite.
- Razorpay supports test mode, hosted checkout, signed payment verification, and webhooks, which is what `SPEC.md` §9.3 needs.
- The `PaymentProvider` interface keeps a later Stripe (or other) adapter possible without rewriting checkout.

**Open until Phase 0.** Razorpay needs international payments enabled for non-INR charges. A GBP test payment on day one decides whether D-8 stays on GBP. See `SPEC.md` §9.4.

---

## D-10 — Delivery charges

**Ambiguity.** The PRD does not mention delivery charges, shipping methods, or courier integration.

**Decision.** Delivery is included in the displayed price. Orders have a `delivery_minor` column, seeded and stored as `0`. Courier integration is out of scope.

**Why.** PRD §5 asks for "no surprises" at checkout. A zero delivery line keeps the schema ready if a later version charges for delivery, without inventing rates the brief never gave.

---

## D-11 — Visitor "initiate signup / first order"

**Ambiguity.** PRD §3 lets a public visitor "initiate signup / first order." It does not say whether a visitor may save, upload, or pay without an account.

**Decision.** Visitors may browse, configure, price, and design. The draft lives in local storage. Saving a job, uploading artwork, or paying requires an account. The draft survives signup and is attached to the new account.

**Why.** Lowest friction for a first visit, without anonymous orders that cannot be tied to a customer, a proof log, or an invoice.

---

## D-12 — One-click reorder versus the approval gate

**Ambiguity.** PRD §9 requires one-click reorder from saved artwork without redesigning. PRD §8 says print-ready files unlock only once a proof is approved.

**Decision.** Reorder copies the approved snapshot as v1 of a new job, records a `carried_over` approval, and goes straight to checkout at the current price. Editing the artwork creates v2, which needs a new approval. Changing quantity is allowed. CSV jobs keep their rows unless the customer uploads a new CSV.

**Why.** The artwork hash is identical, so the previous approval still describes what will be printed. The gate is never skipped: the new job still has an approved proof whose hash matches the snapshot.

---

## D-13 — Gallery of real work

**Ambiguity.** PRD §12 requires "a gallery of real work organised by product family." This assignment has no existing print-house photography.

**Decision.** Gallery items are produced with this platform's own print engine and labelled "Sample work."

**Why.** Honest labelling, and the gallery demonstrates the engine rather than stock photos the PRD's visual direction also rejects.

---

## D-14 — Several products on one order

**Ambiguity.** The PRD talks about orders and jobs without saying whether one checkout can hold several products.

**Decision.** Yes. An order has many jobs. The pipeline stage, proof versions, and print files belong to the job, not the order.

**Why.** The six divisions run on different machines at different speeds. One customer payment can still produce several jobs that finish independently. Filenames include the job number (`J1`, `J2`) because one order may hold two jobs of the same product type.

---

## D-15 — Colour standard

**Ambiguity.** PRD §7 requires high-resolution, production-ready PDF and PNG with bleed and resolution per product type. It does not name a colour standard, ICC profile, or PDF/X.

**Decision.** CMYK products use CMYK values converted by formula, with no ICC profile. The output is not claimed as PDF/X. Mono products use black only. Images in design PDFs are embedded in RGB; that limit is listed in the README.

**Why.** An honest production limit is better than a false PDF/X claim. An ICC conversion step can be added in the renderer later without changing the design document or `layoutDesign()`.

---

## D-16 — Seed values the spec does not fully number

**Ambiguity.** `SPEC.md` §6.2 gives size, bleed, safe area, dpi, colour, and CSV flags. §6.3 gives worked rates for labels, race numbers, and stamps. It does not give keep-out millimetres, second-material rates, or option prices for every product.

**Decision.** Seed two materials and two options per product. Keep the first-material rates from §6.3 where they exist (labels 1600, race 900, stamps 100000). Race numbers offer a “Safety pins” option at 30000 so the §6.3 race rows can be entered. Pin-hole keep-outs are 10 × 10 mm, inset 6 mm from each trim corner. MTB cable-tie keep-outs are 14 × 10 mm, inset 8 mm. MTB, trophy, and laser base rates and setup fees are chosen starting values in `supabase/seed.sql`.

**Why.** Prices and geometry must live in the database. Phase 2 can change a rate by editing seed or the admin form without a code change.

---

## D-17 — Storage path layout

**Ambiguity.** Production filenames are specified. Artwork, proof, and invoice object paths are not.

**Decision.** Private customer objects use `{account_id}/{generated_id}`. Production objects use the order-number folders in `SPEC.md` §8.3. `public-media` holds catalogue paths. Signed URLs last 5 minutes.

**Why.** RLS can allow a row when `is_member` of the first folder, and generated ids avoid user filenames (`SPEC.md` §14.2).

---

## D-18 — Local catalogue fallback and settings reads

**Ambiguity.** `SPEC.md` says sizes and prices live in the database, never in code. Phase 1 also left `/api/v1/*` returning 503 without Supabase. Phase 2 still has to let a visitor configure and price (D-11), including on a machine with no project keys. Customers have no RLS policy on `settings`.

**Decision.** When `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is missing, catalogue pages and `GET /api/v1/products`, `GET /api/v1/products/:slug`, and `POST /api/v1/price` use a local copy of `supabase/seed.sql`. When Supabase is configured, those routes read divisions, products, materials, options, and tiers from the database. VAT and currency are read from `settings` with the service role if `SUPABASE_SECRET_KEY` is set; otherwise the seed defaults GBP and 20% apply. Other `/api/v1` routes still require Supabase.

**Why.** The live price must work before a reviewer has created a project, and the charged price must still be recomputed on the server from catalogue rates. The local copy is a fallback, not a second price list: once the database is connected, seed edits in SQL are what the shop uses.

---

## D-19 — fitText line height and vertical placement

**Ambiguity.** `SPEC.md` §7.4 starts at “the size whose line height fits the box” and does not name the line-height metric. It also does not say where the fitted line sits vertically in the box.

**Decision.** Line height is `(font.ascender − font.descender) / unitsPerEm`. The fitted line is vertically centred in the element box. Horizontal alignment follows the element’s `left` | `centre` | `right`.

**Why.** With Jost Bold, that line height is 1.445 em. An 80 mm box then starts at 156.94 pt, which is the §7.4 golden for `7` and `1042`. Cap height or a 1 em line would miss those values.

---

## D-20 — Filename approval date time zone

**Ambiguity.** `SPEC.md` §8.3 says `Date` is the proof approval date in the business time zone, and does not name the zone.

**Decision.** Use `Europe/London`.

**Why.** D-8 treats the business as UK-style. Holding one zone keeps regenerated filenames stable.

---

## D-21 — Shape line geometry

**Ambiguity.** A shape element has `x, y, w, h` and `kind: 'line'`. The spec does not say whether the line is a diagonal, a top edge, or a midline.

**Decision.** Draw the horizontal midline of the box, then apply the element rotation around the centre.

**Why.** The box is the selectable area. A midline rule is the usual meaning of a line tool with a height.

---

## D-22 — Keep-out overlap beyond corners

**Ambiguity.** SPEC §7.3 says the four rotated corners must stay inside the safe area and outside keep-outs. A wide text box can still cover a pin-hole keep-out while all four corners sit outside that hole.

**Decision.** Keep the corner tests. Also refuse a design when the rotated element overlaps a keep-out rectangle.

**Why.** Keep-outs exist so pins and cable ties do not punch through ink. Corner-only tests would allow that.

---

## D-23 — Template corner radius units

**Ambiguity.** Seed templates store `"radius": 0.08` on a trim of `{ "w": 1, "h": 1 }`. The spec does not say whether that radius is already millimetres.

**Decision.** When converting a template, treat radius as a fraction of `min(trim.w, trim.h)`.

**Why.** Positions are fractions of the safe area so one template works at any size. Radius has to scale the same way.

---

## D-24 — Contrast against a null background

**Ambiguity.** SPEC §7.6 deducts when text contrast against the background is below 3:1. Some templates set `background.colour` to null.

**Decision.** Score contrast against `#FFFFFF` when the background is null.

**Why.** A missing fill still prints on the substrate. White is the preview stand-in used elsewhere in the designer.

---

## D-25 — Upload preview without Supabase

**Ambiguity.** SPEC §7.5 stores uploads in Supabase. Phase 4 must still run on a machine with no project keys.

**Decision.** If Storage is not configured, inspect the file on `POST /api/v1/uploads/preview` and return `stored: false`. The designer says the file was not stored.

**Why.** A local preview is useful. Claiming a successful upload would be false.

---

## D-26 — Catalogue fallback when the live schema is missing

**Ambiguity.** D-18 falls back to seed only when Supabase keys are absent. A machine can have keys while `public.divisions` is still missing.

**Decision.** If a catalogue or template query fails because the table is not in the schema cache, use the seed copy. Permission errors, empty results after migration, and other query failures still surface.

**Why.** Visitors must still configure and price (D-11). Hiding a real database error after migrations exist would be worse than a temporary seed fallback.

---

## D-27 — Accounting due date

**Ambiguity.** SPEC §9.5 requires a DueDate column and does not give payment terms.

**Decision.** Export the invoice date as the due date.

**Why.** Inventing net-30 terms would be a business rule the brief never stated.

---

## D-28 — Local proof preview

**Ambiguity.** Proof approval needs a stored version. Phase 5 still has to be exercisable when schema is missing.

**Decision.** `/proofs/preview` draws the local draft with the proof watermark and toggles. Approve stays disabled.

**Why.** The review UI can be checked without pretending a proof was stored or approved.

---

## Remaining open items

### GBP versus INR — settled in Phase 0

D-8 chooses GBP and 20% VAT as the starting point. That choice is **not final** until Phase 0 (`SPEC.md` §9.4 and §17).

On the live URL, create one GBP Razorpay test order and pay it with a test card:

- **If it works:** keep GBP. Record the result here.
- **If it is refused:** set currency to INR and load the INR price seed (every rate and setup fee × 100). The pricing formula does not change. Record the refusal and the switch here.

Never show one currency and charge another. Until that test runs, README and seed data should treat GBP as the intended default and INR as the documented fallback.

### Razorpay chosen over Stripe

D-9 is decided: Razorpay test mode, not Stripe. The justification is in [D-9](#d-9--stripe-or-an-equivalent). What remains is operational, not a product choice:

- Confirm Razorpay test keys, webhook secret, and (if GBP is kept) international payments.
- Keep payments behind `PaymentProvider` so the gateway can change later.

### Other items still waiting on the build

These are not PRD ambiguities. They are facts the spec itself marks as unproven or unfinished:

- `pdfjs-dist` PDF upload previews and Vercel deployment were not tested when the spec was written. Phase 0 covers them on the live URL.
- Test login emails and passwords are created at submission time and sent in the handover email. They are not stored in this repository.
- Live URL, new Vercel account, and new Supabase project do not exist yet.

---

## How to add a decision

When the build hits a new silence or contradiction:

1. Add the next `D-n` row to the table.
2. Write the ambiguity, the decision, and why.
3. If the PRD and the spec disagree, follow the PRD and say so here.
