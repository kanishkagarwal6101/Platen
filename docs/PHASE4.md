# Phase 4 — designer and uploads

Konva editor, print-area constraints, templates, upload preflight, and the print-readiness score. Proof approval, checkout, and CSV merge stay in later phases.

## Designer

`/design/draft` is the visitor designer. `/design/[jobId]` needs a session. Konva loads only through `DesignerLoader` on those routes.

The canvas draws `layoutDesign()` path data. It does not use Konva text layout. Geometry in the design JSON is millimetres.

Templates from `supabase/seed.sql` (or the local seed copy) store positions as fractions of the safe area. Opening a template converts those fractions to millimetres for the current size.

Visitors autosave to `localStorage` one second after the last change. Saving a job or uploading a file needs an account (D-11). The local draft survives signup because it stays in the same browser.

## Constraints and score

`validateDesign()` checks rotated corners against the safe area and keep-outs. The browser clamps drag, resize, and rotate. `POST /api/v1/designs/validate` and job save return 422 with element ids when a design is unprintable.

The print-readiness score follows SPEC §7.6. Any blocker makes the score 0.

## Uploads

With Supabase configured, `POST /api/v1/uploads` returns a signed Storage URL. The browser uploads directly. The server then reads the stored bytes, checks type, preflight, and sets `needs_staff_check`.

Without Supabase, `POST /api/v1/uploads/preview` can inspect a file and returns `stored: false`. The UI does not claim the file was saved.

AI files that start with `%PDF` follow the PDF path. Other AI files are accepted for a manual staff proof.

## Open locally

```bash
npm run dev
```

Open a product, for example [http://localhost:3000/products/race-event-numbers](http://localhost:3000/products/race-event-numbers), then **Design this job**. Or open [http://localhost:3000/design/draft?product=race-event-numbers](http://localhost:3000/design/draft?product=race-event-numbers).
