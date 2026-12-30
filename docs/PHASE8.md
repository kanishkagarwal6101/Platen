# Phase 8 — gallery, motion, emails, accessibility, docs

Public gallery, motion, HTML email, and a WCAG-oriented pass on public pages. Sample work is labelled (D-13). Playwright was not added.

## Gallery

Open `/gallery`. Items are grouped by product family. Each card shows the engine PNG, specs, **Sample work**, and **Make one like this**, which opens `/products/[slug]` with that size and material.

Images live in `public/gallery/`. Regenerate them with:

```bash
npm run phase8:gallery
```

Apply `supabase/migrations/20261230180000_phase8_gallery_specs.sql` after the Phase 7 grants migration so stored specs include configurator fields.

## Motion and accessibility

- Transitions are 200 ms ease-out. The live price rolls for 200 ms.
- Dimension lines on the setup sheet ease when size changes.
- Approving a proof shows a stamp-style “Approved vN” mark.
- `prefers-reduced-motion` turns those animations off.
- Public pages have a skip link, labelled fields, visible focus, and `aria-live` on the price.

## Email

SPEC §12 triggers send HTML and text. Links open signed-in pages. Print-ready files are never attached. SMTP failure is recorded in `email_log` and does not fail the triggering action.

## Checks

```bash
npm run typecheck
npm test
npm run lint
npm run build
```
