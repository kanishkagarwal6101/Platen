# Decisions

The PRD says that identifying and resolving ambiguity is part of the assessment. Where the brief was silent, I made a reasonable choice, wrote it down, and I am ready to defend it.

This file is that record. The PRD wins if anything here disagrees with it. Sizes, prices, and bleed live in the database, not in code.

I wrote each item as: what was unclear, what I chose, and why.

---

## Decision table

| ID | What was unclear | What I chose | Why |
|---|---|---|---|
| D-1 | The pipeline starts at QUOTE, but the PRD also says no quote forms | A quote is an unpaid, instantly priced job. The system creates it | Both sections can be true. Staff still see unpaid work |
| D-2 | Approve then pay, versus ORDER before PROOF | Designs: approve, then pay. Uploads: pay, staff check, then approve | I can validate a design I generated. I cannot fully validate a customer's file |
| D-3 | Customers get their order "files", but never production files | Customers get proofs, their own uploads and CSVs, and invoices | The production-file rule is explicit |
| D-4 | "Score" on saved designs is never defined | I show the saved configuration and a print-readiness score out of 100 | Either reading of the word is covered |
| D-5 | Contents says eight outcomes; the list has seven | I treated CSV merge as the eighth | It is required, and it has no line of its own |
| D-6 | MTB boards are not defined | Handlebar race boards, fixed with cable ties | They sit beside race numbers and use the same CSV merge |
| D-7 | Stamps are not defined | Rubber stamps, one colour, mirrored production file | A stamp die has to be mirrored to print the right way round |
| D-8 | Currency and VAT rate are not given | INR and 20% VAT, both in settings | I started with GBP. Razorpay refused it because the account takes domestic Indian cards only |
| D-9 | "Stripe or an equivalent" | Razorpay test mode | Stripe is invite-only for new accounts in India |
| D-10 | Delivery charges are not mentioned | Delivery is included. The delivery amount is 0 | Checkout should have no surprise fee |
| D-11 | A visitor may "initiate signup / first order" | Visitors can configure, price, and design. Saving, uploading, or paying needs an account | Low friction, without anonymous orders |
| D-12 | One-click reorder versus the approval gate | Reorder copies the approved snapshot and carries the approval over | The artwork hash is unchanged, so the approval still holds |
| D-13 | "Gallery of real work", but I had none | Engine-made samples, labelled "Sample work" | Honest, and it shows the print engine |
| D-14 | Can one order hold several products? | Yes. Stage, proofs, and files belong to the job | The six divisions finish at different speeds |
| D-15 | Colour standard is not named | CMYK by formula, no ICC profile, not claimed as PDF/X | An honest limit is better than a false PDF/X claim |
| D-16 | Seed rates beyond the worked examples | Two materials and two extras per product. Worked rates kept where the spec gave them | Prices have to live in the database |
| D-17 | Storage paths beyond production filenames | Private files live under `{account_id}/…` | RLS can check the first folder without trusting a user filename |
| D-18 | Catalogue when Supabase is not configured | Fall back to the seed catalogue | A visitor must still be able to price a product |
| D-19 | fitText line height is not numbered | Line height comes from the font's ascender and descender | That metric matches the Jost Bold golden sizes |
| D-20 | Filename time zone is not named | `Europe/London` | Regenerating a file must keep the same date stamp |
| D-21 | A line element's box does not say which edge is the line | Horizontal midline, then rotation | The box is the hit area |
| D-22 | Keep-out tests by corners only | Also reject overlap with the keep-out rectangle | A pin hole must stay clear of ink |
| D-23 | Template radius is stored on a 1 × 1 trim | Treat radius as a fraction of the shorter trim side | One template can open at any size |
| D-24 | Contrast needs a background; some templates store none | Score against white | Unprinted stock is previewed as white |
| D-25 | Uploads with no Supabase | Preview locally and say the file was not stored | A local preview is useful. A fake store is not |
| D-26 | Keys exist, but tables do not | Fall back to seed only when the table is missing | A missing schema should not blank the shop |
| D-27 | Accounting due date is not specified | Due date equals the invoice date | The brief gives no payment terms |
| D-28 | Proof review with no saved job | Local watermarked preview. Approve stays off | The review screen can be checked without a fake approval |
| D-29 | Copies per CSV row has no default | Default 1. A CSV job still cannot exceed 500 items | One piece per row is the usual race-number case |
| D-30 | CSV merge with no schema | Parse and preview locally. Store nothing | Same reason as the local proof preview |
| D-31 | One main PNG for a multi-row CSV job | The main PNG is the first included row | A 500-page PNG is not a useful single file |
| D-32 | Settings read denied to the service role | Use seed currency and VAT | A missing grant must not blank pricing |
| D-33 | Dashboard read denied | Show the grant failure | An empty queue would look like success |
| D-34 | Reorder from a design with no approved proof | Load the artwork. The customer still proofs it | The approval gate is never skipped |
| D-35 | Quantity change on a carried-over reorder | Re-price, issue a new version, carry the approval again | The artwork did not change |
| D-36 | When a completed job leaves the queue | Completing a job also archives it | Finished work should leave the live board |
| D-37 | Catalogue reads with no session | Use the publishable key and no cookie | Visitors may configure and design |
| D-38 | Gallery paths before Storage is filled | Commit the engine PNGs under `public/gallery/` | The gallery must work with no uploaded objects |
| D-39 | Spec lists React Email | HTML string templates plus a text part | The eight mail triggers need a readable message, not a React renderer |
| D-40 | Gallery when schema is missing | Fall back to the seed gallery | Same reason as the catalogue fallback |
| D-41 | Draft carts kept the old currency | Opening the cart re-prices from current rates | After the INR switch, a cart must not keep showing GBP |
| D-42 | Checkout lock after a failed payment | Ask Razorpay whether it was paid. If not, unlock | Localhost often never receives the failure webhook |
| D-43 | Look of the storefront | Dark glass, one orange accent, Jost and IBM Plex | The PRD asks for one accent on a neutral base, and names no palette |
| D-44 | Checkout waited for print files and email | Mark paid, return, then generate files and mail | A live payment succeeded while the page still showed a verify error |
| D-45 | Shop name | Customer-facing name is Platen | I wanted a name that belongs to the product, not the assignment issuer |
| D-46 | Cart remove versus append-only job events | Archive the unpaid quote. Keep the job and its events | Job events cannot be deleted |
| D-47 | Storefront re-read the catalogue on every visit | Keep the last catalogue and gallery for 30 seconds | Rates change rarely. Pages should not wait on the same read |
| D-48 | A second click on Get my proof | Return the current version if nothing changed | A second click was creating v2 and cancelling the approval on v1 |
| D-49 | Mail to test accounts | Refuse reserved test domains and log the failure | Test accounts were bouncing mail into the shop inbox |
| D-50 | How an uploaded file sits on the product | Treat the upload as a one-image design | One layout path draws designs and uploads, so proof and print match |
| D-51 | When a customer can approve an upload | Staff check the file and issue the proof first | Uploaded files need a human check before approval |
| D-52 | Colour of logos and uploaded PDFs | Keep supplied colours. One-colour products print black | Converting without an ICC profile would shift brand colours |
| D-53 | What staff can edit in the catalogue | Prices, names, availability, and discount steps | Deleting a material or extra could break jobs that already use it |

---

## The PRD ambiguities

### D-1 — Quote without a quote form

**What was unclear.** The pipeline starts at QUOTE. The pricing section says there are no quote forms and no waiting.

**What I chose.** A quote is a job created when a customer saves a valid configuration and price. It is unpaid. Nobody fills in a form, and nobody waits for a person to reply.

**Why.** Both sections can be true at once. Staff still see unpaid work. Customers still get an instant price.

### D-2 — Approve then pay, versus ORDER before PROOF

**What was unclear.** The overview says design or upload, approve a proof, then pay. The pipeline puts ORDER before PROOF.

**What I chose.**

- In-browser designs: approve, then pay.
- Uploaded artwork: pay, staff check the file, then the customer approves the proof.
- Print files unlock only when the current proof is approved and the order is paid.

**Why.** I can validate a design the engine made. I cannot fully validate a file the customer uploaded, so a person checks it. The approval gate still holds.

### D-3 — Customer "files" versus production files

**What was unclear.** Accounts should give customers their orders' files. The customer dashboard says they never see production files.

**What I chose.** Customers get watermarked proofs, their own uploads and CSVs, and invoices. Print-ready PDFs, PNGs, and the production bucket are admin only.

**Why.** The production-file rule is explicit, so it wins. Customers still get the files they are allowed to see.

### D-4 — Undefined "score"

**What was unclear.** The customer dashboard asks for "Score / configuration of saved designs." Score is never defined.

**What I chose.** I show both the saved configuration and a print-readiness score out of 100, with the reason for every deduction.

**Why.** Either reading is covered, and the score is useful: blockers stop a proof, and weaker issues lower the number.

### D-5 — Eight outcomes versus seven listed

**What was unclear.** The contents page says eight outcomes. The objectives list seven.

**What I chose.** I built the seven listed outcomes, and treated CSV variable-data merge as the eighth.

**Why.** CSV merge is required and has no line of its own. That matches the contents page without inventing a feature.

### D-6 — Undefined MTB boards

**What was unclear.** The brief names MTB boards and never defines the product.

**What I chose.** Mountain-bike race number boards that fix to handlebars with cable ties.

**Why.** They sit beside race numbers, share the CSV merge, and need keep-outs for the cable-tie holes.

### D-7 — Undefined stamps

**What was unclear.** The brief names stamps and never defines the product.

**What I chose.** Rubber stamps: one colour, with a mirrored production file. The customer's proof stays readable and says the production file is mirrored.

**Why.** A print house in this brief makes rubber stamps, and a stamp die must be mirrored.

### D-8 — Currency and VAT

**What was unclear.** The brief asks for VAT-inclusive totals and a Xero-ready export. It names neither a currency nor a VAT rate.

**What I chose.** I started with GBP and 20% VAT. After the Razorpay test, I kept 20% VAT and switched to INR. Both values live in settings. Money is stored as integer paise.

**Why.** VAT and Xero suggested a UK-style start. Holding the values in settings let me switch currency without changing the formula.

**What happened.** On 30 December 2026 a GBP test payment of £4.48 was refused: international cards are not allowed, and the account accepts domestic Indian cards only. I multiplied every seed rate and setup fee by 100. The pricing formula did not change. I never show one currency and charge another.

### D-9 — Stripe or an equivalent

**What was unclear.** The brief asks for Stripe or an equivalent PCI-compliant provider.

**What I chose.** Razorpay in test mode, behind a payment interface. Card details never touch this server.

**Why.** The brief allows an equivalent. Stripe is invite-only for new accounts in India, and a selection build cannot depend on an invite. Razorpay gives test mode, hosted checkout, signed verification, and webhooks.

### D-10 — Delivery charges

**What was unclear.** The brief does not mention delivery charges, shipping methods, or couriers.

**What I chose.** Delivery is included in the displayed price. Orders store a delivery amount of 0.

**Why.** Checkout should have no surprises. A zero delivery line leaves room to charge later without inventing rates the brief never gave.

### D-11 — Visitor signup and first order

**What was unclear.** A visitor may initiate signup or a first order. The brief does not say whether they may save, upload, or pay without an account.

**What I chose.** Visitors may browse, configure, price, and design. The draft lives in the browser. Saving, uploading, or paying needs an account. The draft survives signup.

**Why.** Lowest friction for a first visit, without anonymous orders that cannot be tied to a customer, a proof log, or an invoice.

### D-12 — One-click reorder versus the approval gate

**What was unclear.** Customers must reorder from saved artwork without redesigning. Print files unlock only after a proof is approved.

**What I chose.** Reorder copies the approved snapshot as version 1 of a new job, records a carried-over approval, and goes to checkout at the current price. Editing the artwork creates a new version that needs a new approval. Quantity may change.

**Why.** The artwork hash is identical, so the previous approval still describes what will be printed. The gate is never skipped.

### D-13 — Gallery of real work

**What was unclear.** The brief asks for a gallery of real work. This assignment has no print-house photography.

**What I chose.** Gallery items are made with this platform's own print engine and labelled "Sample work."

**Why.** Honest labelling, and the gallery shows the engine rather than stock photos.

### D-14 — Several products on one order

**What was unclear.** The brief talks about orders and jobs without saying whether one checkout can hold several products.

**What I chose.** Yes. An order has many jobs. Stage, proofs, and print files belong to the job.

**Why.** The six divisions run on different machines at different speeds. One payment can still produce jobs that finish independently.

### D-15 — Colour standard

**What was unclear.** The brief asks for production-ready PDF and PNG, with bleed and resolution per product. It names no colour standard, ICC profile, or PDF/X.

**What I chose.** CMYK products use CMYK values converted by formula, with no ICC profile. I do not claim PDF/X. Mono products use black only.

**Why.** An honest production limit is better than a false PDF/X claim. An ICC step can be added later without changing the design document.

### D-45 — Shop name

**What was unclear.** The brief does not name the shop.

**What I chose.** The customer-facing name is Platen. Digital Heroes remains the assignment issuer.

**Why.** The live site should read as a product, not as a homework label.

---

## Other choices I made during the build

These were not contradictions in the PRD. They were silences I had to close so the app could run.

### D-16 — Seed values the brief does not number

I seed two materials and two extras per product. Where a worked rate exists, I kept it. Pin-hole keep-outs are 10 × 10 mm. MTB cable-tie keep-outs are 14 × 10 mm. Other starting rates live in `supabase/seed.sql`.

Prices and geometry must live in the database. Admin can change a rate without a code change.

### D-17 — Storage paths

Private customer files use `{account_id}/{generated_id}`. Production files use order-number folders. Signed URLs last 5 minutes.

RLS can allow a row from the first folder, and generated ids avoid user filenames.

### D-18, D-26, D-32, D-40 — Fallbacks when the database is missing

If Supabase is missing, a table is missing, or settings cannot be read, the shop uses the seed catalogue, currency, VAT, and gallery. Dashboards do not invent orders. Once the database is connected, it is the source of truth.

A reviewer must still be able to price a product. An empty admin queue must not hide a permission error.

### D-19 — Text fitting

Line height is `(ascender − descender) / unitsPerEm`. The fitted line is vertically centred. With Jost Bold, an 80 mm box starts at 156.94 pt, which matches the golden sizes I used while building.

### D-20 — Filename time zone

Approval dates in production filenames use `Europe/London`, so a regenerated file keeps the same date stamp.

### D-21 to D-24 — Geometry and contrast

A line is the horizontal midline of its box. Keep-out checks reject overlap, not only corners. Template radius scales with the shorter trim side. Missing backgrounds are scored against white.

### D-25, D-28, D-30 — Local checks without a database

Upload preview, proof preview, and CSV preview can run locally. They do not claim that a file, proof, or CSV was stored.

### D-27 — Accounting due date

The export uses the invoice date as the due date. Inventing net-30 terms would be a business rule the brief never stated.

### D-29 and D-31 — CSV quantity and files

Copies per row default to 1. A CSV job cannot exceed 500 items. The main PNG is the first included row. The main PDF holds every row as a page.

### D-33 to D-36 — Dashboards, reorder, archive

A denied dashboard read shows the grant failure. Reorder carries approval only from a matching approved snapshot. A quantity change reissues the proof and carries the approval again. Completing a job archives it.

### D-37 to D-39 — Public reads, gallery files, email

Public catalogue reads use the publishable key. Gallery PNGs are committed in the repo. Transactional mail is HTML plus text, and a mail failure does not undo payment or proof work.

### D-41 to D-44 — Cart, checkout, and look

Opening the cart re-prices draft jobs in the shop currency. A failed Razorpay attempt unlocks checkout after I confirm the order was not paid. The storefront uses a dark glass look with one orange accent. Checkout marks the order paid first, then generates files and sends mail.

### D-46 to D-49 — Cart, cache, proofs, test mail

Removing a cart item archives the unpaid quote and keeps its events. Catalogue and gallery reads are cached for 30 seconds. A repeat proof request returns the current version if nothing changed. Mail to reserved test domains is refused.

### D-50 to D-53 — Uploads, logos, and admin catalogue

An upload becomes a one-image design, so proof and print use the same layout path. Staff check an upload and issue the proof before the customer can approve it. Logos and uploaded PDFs keep their supplied colours, except on one-colour products. Staff can edit prices, names, availability, and discounts. Adding or deleting a material or extra stays in SQL, because deleting a row could break jobs that already use it.

---

## Still open at submission

- Customer and admin test logins are created for handover and sent in the submission email. They are not stored in this repository.
