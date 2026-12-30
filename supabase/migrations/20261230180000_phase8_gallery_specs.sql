-- Phase 8: gallery specs carry the configurator fields used by "Make one like this".
-- Safe to re-run. Does not invent client photography (D-13).

update public.gallery_items
set specs = '{"sizeMm":"50 × 50","material":"White vinyl","widthMm":50,"heightMm":50,"shape":"ellipse","productSlug":"labels-stickers","materialId":"33333333-3333-4333-8333-000000000101","quantity":1}'::jsonb
where id = '77777777-7777-4777-8777-000000000001';

update public.gallery_items
set specs = '{"sizeMm":"210 × 148","material":"Tyvek","widthMm":210,"heightMm":148,"shape":"rect","productSlug":"race-event-numbers","materialId":"33333333-3333-4333-8333-000000000201","quantity":1}'::jsonb
where id = '77777777-7777-4777-8777-000000000002';

update public.gallery_items
set specs = '{"sizeMm":"200 × 180","material":"Corrugated plastic","widthMm":200,"heightMm":180,"shape":"rounded","productSlug":"mtb-boards","materialId":"33333333-3333-4333-8333-000000000301","quantity":1}'::jsonb
where id = '77777777-7777-4777-8777-000000000003';

update public.gallery_items
set specs = '{"sizeMm":"60 × 40","material":"Rubber die","widthMm":60,"heightMm":40,"shape":"rect","productSlug":"stamps","materialId":"33333333-3333-4333-8333-000000000401","quantity":1}'::jsonb
where id = '77777777-7777-4777-8777-000000000004';

update public.gallery_items
set specs = '{"sizeMm":"80 × 40","material":"Brushed gold laminate","widthMm":80,"heightMm":40,"shape":"rect","productSlug":"trophies","materialId":"33333333-3333-4333-8333-000000000501","quantity":1}'::jsonb
where id = '77777777-7777-4777-8777-000000000005';

update public.gallery_items
set specs = '{"sizeMm":"150 × 100","material":"Birch plywood 3 mm","widthMm":150,"heightMm":100,"shape":"rect","productSlug":"laser-cut-work","materialId":"33333333-3333-4333-8333-000000000601","quantity":1}'::jsonb
where id = '77777777-7777-4777-8777-000000000006';
