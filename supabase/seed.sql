-- Phase 1 seed. SPEC §6.2. Sizes, prices, bleed and similar numbers live here,
-- never in application code. Currency and VAT are settings. After the Phase 0
-- Razorpay refusal, currency is INR and every GBP rate/setup fee is × 100 (D-8).
-- Re-running is safe: catalogue rows use fixed ids and ON CONFLICT DO NOTHING.

-- ---------------------------------------------------------------------------
-- Settings
-- ---------------------------------------------------------------------------

insert into public.settings (key, value) values
  ('currency', '"INR"'::jsonb),
  ('vat_rate_bp', '2000'::jsonb),
  ('business', '{
    "name": "Digital Heroes",
    "legalName": "Digital Heroes Print Ltd",
    "addressLines": ["Unit 4, Setup Sheet Works", "Manchester", "M1 1AA", "United Kingdom"],
    "vatNumber": "GB000000000",
    "email": "hello@digitalheroes.example",
    "timezone": "Europe/London"
  }'::jsonb),
  ('account_codes', '{
    "sales": "200",
    "vat": "2200",
    "taxType": "20% (VAT on Income)"
  }'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Divisions
-- ---------------------------------------------------------------------------

insert into public.divisions (id, slug, name, code, description, sort_order, active) values
  ('11111111-1111-4111-8111-000000000001', 'labels-stickers', 'Labels & stickers', 'LABELS',
   'Custom labels and stickers in any size from 20 mm.', 1, true),
  ('11111111-1111-4111-8111-000000000002', 'race-event-numbers', 'Race & event numbers', 'RACE',
   'Pin-on race numbers with optional variable names and numbers.', 2, true),
  ('11111111-1111-4111-8111-000000000003', 'mtb-boards', 'MTB boards', 'MTB',
   'Handlebar race boards with cable-tie keep-outs.', 3, true),
  ('11111111-1111-4111-8111-000000000004', 'stamps', 'Stamps', 'STAMP',
   'Rubber stamps, one colour, with a mirrored production file.', 4, true),
  ('11111111-1111-4111-8111-000000000005', 'trophies', 'Trophies', 'TROPHY',
   'Engraved trophy plates, including CSV name lists.', 5, true),
  ('11111111-1111-4111-8111-000000000006', 'laser-cut-work', 'Laser-cut work', 'LASER',
   'Laser-cut and engraved pieces with a cut line.', 6, true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Products (one flexible product per division)
-- Rates match SPEC §6.3 where the spec gives a worked example.
-- ---------------------------------------------------------------------------

insert into public.products (id, division_id, slug, name, config, config_version, active) values
(
  '22222222-2222-4222-8222-000000000001',
  '11111111-1111-4111-8111-000000000001',
  'labels-stickers',
  'Custom labels',
  '{
    "code": "LABELS",
    "size": { "minW": 20, "maxW": 300, "minH": 20, "maxH": 300, "defaultW": 50, "defaultH": 50,
      "presets": [
        { "label": "50 × 50", "w": 50, "h": 50 },
        { "label": "80 × 50", "w": 80, "h": 50 },
        { "label": "100 × 100", "w": 100, "h": 100 }
      ] },
    "shapes": ["rect", "rounded", "ellipse"],
    "orientation": true,
    "quantity": { "min": 1, "max": 10000 },
    "print": { "bleedMm": 2, "safeMm": 2, "dpi": 300, "colourMode": "cmyk", "mirror": false, "cutLine": true, "keepouts": [] },
    "variableData": false,
    "setupFee": 50000,
    "baseRate": 4000000
  }'::jsonb,
  1, true
),
(
  '22222222-2222-4222-8222-000000000002',
  '11111111-1111-4111-8111-000000000002',
  'race-event-numbers',
  'Race numbers',
  '{
    "code": "RACE-NUMBERS",
    "size": { "minW": 100, "maxW": 300, "minH": 100, "maxH": 250, "defaultW": 210, "defaultH": 148,
      "presets": [
        { "label": "A5 210 × 148", "w": 210, "h": 148 },
        { "label": "A4 297 × 210", "w": 297, "h": 210 }
      ] },
    "shapes": ["rect"],
    "orientation": true,
    "quantity": { "min": 1, "max": 10000 },
    "print": { "bleedMm": 3, "safeMm": 8, "dpi": 300, "colourMode": "cmyk", "mirror": false, "cutLine": false,
      "keepouts": [
        { "anchor": "tl", "dx": 6, "dy": 6, "w": 10, "h": 10 },
        { "anchor": "tr", "dx": 6, "dy": 6, "w": 10, "h": 10 },
        { "anchor": "bl", "dx": 6, "dy": 6, "w": 10, "h": 10 },
        { "anchor": "br", "dx": 6, "dy": 6, "w": 10, "h": 10 }
      ] },
    "variableData": true,
    "setupFee": 0,
    "baseRate": 25000000
  }'::jsonb,
  1, true
),
(
  '22222222-2222-4222-8222-000000000003',
  '11111111-1111-4111-8111-000000000003',
  'mtb-boards',
  'MTB boards',
  '{
    "code": "MTB-BOARDS",
    "size": { "minW": 120, "maxW": 300, "minH": 120, "maxH": 250, "defaultW": 200, "defaultH": 180,
      "presets": [
        { "label": "200 × 180", "w": 200, "h": 180 },
        { "label": "250 × 200", "w": 250, "h": 200 }
      ] },
    "shapes": ["rect", "rounded"],
    "orientation": true,
    "quantity": { "min": 1, "max": 10000 },
    "print": { "bleedMm": 3, "safeMm": 8, "dpi": 300, "colourMode": "cmyk", "mirror": false, "cutLine": false,
      "keepouts": [
        { "anchor": "tl", "dx": 8, "dy": 8, "w": 14, "h": 10 },
        { "anchor": "tr", "dx": 8, "dy": 8, "w": 14, "h": 10 },
        { "anchor": "bl", "dx": 8, "dy": 8, "w": 14, "h": 10 },
        { "anchor": "br", "dx": 8, "dy": 8, "w": 14, "h": 10 }
      ] },
    "variableData": true,
    "setupFee": 0,
    "baseRate": 28000000
  }'::jsonb,
  1, true
),
(
  '22222222-2222-4222-8222-000000000004',
  '11111111-1111-4111-8111-000000000004',
  'stamps',
  'Rubber stamps',
  '{
    "code": "STAMPS",
    "size": { "minW": 20, "maxW": 100, "minH": 10, "maxH": 80, "defaultW": 60, "defaultH": 40,
      "presets": [
        { "label": "60 × 40", "w": 60, "h": 40 },
        { "label": "40 × 40", "w": 40, "h": 40 }
      ] },
    "shapes": ["rect", "rounded"],
    "orientation": true,
    "quantity": { "min": 1, "max": 10000 },
    "print": { "bleedMm": 0, "safeMm": 1, "dpi": 600, "colourMode": "mono", "mirror": true, "cutLine": false, "keepouts": [] },
    "variableData": false,
    "setupFee": 0,
    "baseRate": 600000000
  }'::jsonb,
  1, true
),
(
  '22222222-2222-4222-8222-000000000005',
  '11111111-1111-4111-8111-000000000005',
  'trophies',
  'Trophy plates',
  '{
    "code": "TROPHIES",
    "size": { "minW": 30, "maxW": 200, "minH": 15, "maxH": 200, "defaultW": 80, "defaultH": 40,
      "presets": [
        { "label": "80 × 40", "w": 80, "h": 40 },
        { "label": "100 × 50", "w": 100, "h": 50 }
      ] },
    "shapes": ["rect", "rounded"],
    "orientation": true,
    "quantity": { "min": 1, "max": 10000 },
    "print": { "bleedMm": 0, "safeMm": 2, "dpi": 600, "colourMode": "mono", "mirror": false, "cutLine": false, "keepouts": [] },
    "variableData": true,
    "setupFee": 0,
    "baseRate": 400000000
  }'::jsonb,
  1, true
),
(
  '22222222-2222-4222-8222-000000000006',
  '11111111-1111-4111-8111-000000000006',
  'laser-cut-work',
  'Laser-cut work',
  '{
    "code": "LASER-CUT",
    "size": { "minW": 30, "maxW": 600, "minH": 30, "maxH": 400, "defaultW": 150, "defaultH": 100,
      "presets": [
        { "label": "150 × 100", "w": 150, "h": 100 },
        { "label": "200 × 200", "w": 200, "h": 200 }
      ] },
    "shapes": ["rect", "rounded", "ellipse"],
    "orientation": true,
    "quantity": { "min": 1, "max": 10000 },
    "print": { "bleedMm": 0, "safeMm": 3, "dpi": 300, "colourMode": "mono", "mirror": false, "cutLine": true, "keepouts": [] },
    "variableData": false,
    "setupFee": 150000,
    "baseRate": 18000000
  }'::jsonb,
  1, true
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Materials: at least two per product. First material matches §6.3 where given.
-- rate_per_cm2 is the integer materialRatePerCm2 used by priceJob.
-- ---------------------------------------------------------------------------

insert into public.materials (id, product_id, name, rate_per_cm2, swatch, active) values
  ('33333333-3333-4333-8333-000000000101', '22222222-2222-4222-8222-000000000001', 'White vinyl', 160000, '#F4F4F2', true),
  ('33333333-3333-4333-8333-000000000102', '22222222-2222-4222-8222-000000000001', 'Clear vinyl', 190000, '#D9E2E4', true),
  ('33333333-3333-4333-8333-000000000201', '22222222-2222-4222-8222-000000000002', 'Tyvek', 90000, '#F7F7F4', true),
  ('33333333-3333-4333-8333-000000000202', '22222222-2222-4222-8222-000000000002', 'Coated card', 140000, '#EFE8D8', true),
  ('33333333-3333-4333-8333-000000000301', '22222222-2222-4222-8222-000000000003', 'Corrugated plastic', 110000, '#E8EEF0', true),
  ('33333333-3333-4333-8333-000000000302', '22222222-2222-4222-8222-000000000003', 'Aluminium composite', 240000, '#C5CDD0', true),
  ('33333333-3333-4333-8333-000000000401', '22222222-2222-4222-8222-000000000004', 'Rubber die', 10000000, '#2A2A2A', true),
  ('33333333-3333-4333-8333-000000000402', '22222222-2222-4222-8222-000000000004', 'Pre-inked pad', 12000000, '#1A1A1A', true),
  ('33333333-3333-4333-8333-000000000501', '22222222-2222-4222-8222-000000000005', 'Brushed gold laminate', 8000000, '#C4A35A', true),
  ('33333333-3333-4333-8333-000000000502', '22222222-2222-4222-8222-000000000005', 'Brushed silver laminate', 8000000, '#B8BFC2', true),
  ('33333333-3333-4333-8333-000000000601', '22222222-2222-4222-8222-000000000006', 'Birch plywood 3 mm', 220000, '#D7B48A', true),
  ('33333333-3333-4333-8333-000000000602', '22222222-2222-4222-8222-000000000006', 'Cast acrylic 3 mm', 310000, '#E8F0F2', true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Options. Race numbers include a 30000 option so §6.3 can be reproduced.
-- ---------------------------------------------------------------------------

insert into public.product_options (id, product_id, group_key, label, price_per_unit, is_default, active) values
  ('44444444-4444-4444-8444-000000000101', '22222222-2222-4222-8222-000000000001', 'finish', 'Matt', 0, true, true),
  ('44444444-4444-4444-8444-000000000102', '22222222-2222-4222-8222-000000000001', 'finish', 'Gloss', 200000, false, true),
  ('44444444-4444-4444-8444-000000000201', '22222222-2222-4222-8222-000000000002', 'pins', 'No pins', 0, true, true),
  ('44444444-4444-4444-8444-000000000202', '22222222-2222-4222-8222-000000000002', 'pins', 'Safety pins', 3000000, false, true),
  ('44444444-4444-4444-8444-000000000301', '22222222-2222-4222-8222-000000000003', 'ties', 'No ties', 0, true, true),
  ('44444444-4444-4444-8444-000000000302', '22222222-2222-4222-8222-000000000003', 'ties', 'Cable ties', 1500000, false, true),
  ('44444444-4444-4444-8444-000000000401', '22222222-2222-4222-8222-000000000004', 'mount', 'Wood mount', 0, true, true),
  ('44444444-4444-4444-8444-000000000402', '22222222-2222-4222-8222-000000000004', 'mount', 'Self-inking', 25000000, false, true),
  ('44444444-4444-4444-8444-000000000501', '22222222-2222-4222-8222-000000000005', 'fixing', 'Self-adhesive', 0, true, true),
  ('44444444-4444-4444-8444-000000000502', '22222222-2222-4222-8222-000000000005', 'fixing', 'Screw holes', 2000000, false, true),
  ('44444444-4444-4444-8444-000000000601', '22222222-2222-4222-8222-000000000006', 'finish', 'Cut only', 0, true, true),
  ('44444444-4444-4444-8444-000000000602', '22222222-2222-4222-8222-000000000006', 'finish', 'Cut and engrave', 4000000, false, true)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Tiers for every product: 100+ 10%, 250+ 15%, 500+ 20%, 1,000+ 30%
-- ---------------------------------------------------------------------------

insert into public.price_tiers (id, product_id, min_qty, discount_bp) values
  ('55555555-5555-4555-8555-000000000101', '22222222-2222-4222-8222-000000000001', 100, 1000),
  ('55555555-5555-4555-8555-000000000102', '22222222-2222-4222-8222-000000000001', 250, 1500),
  ('55555555-5555-4555-8555-000000000103', '22222222-2222-4222-8222-000000000001', 500, 2000),
  ('55555555-5555-4555-8555-000000000104', '22222222-2222-4222-8222-000000000001', 1000, 3000),
  ('55555555-5555-4555-8555-000000000201', '22222222-2222-4222-8222-000000000002', 100, 1000),
  ('55555555-5555-4555-8555-000000000202', '22222222-2222-4222-8222-000000000002', 250, 1500),
  ('55555555-5555-4555-8555-000000000203', '22222222-2222-4222-8222-000000000002', 500, 2000),
  ('55555555-5555-4555-8555-000000000204', '22222222-2222-4222-8222-000000000002', 1000, 3000),
  ('55555555-5555-4555-8555-000000000301', '22222222-2222-4222-8222-000000000003', 100, 1000),
  ('55555555-5555-4555-8555-000000000302', '22222222-2222-4222-8222-000000000003', 250, 1500),
  ('55555555-5555-4555-8555-000000000303', '22222222-2222-4222-8222-000000000003', 500, 2000),
  ('55555555-5555-4555-8555-000000000304', '22222222-2222-4222-8222-000000000003', 1000, 3000),
  ('55555555-5555-4555-8555-000000000401', '22222222-2222-4222-8222-000000000004', 100, 1000),
  ('55555555-5555-4555-8555-000000000402', '22222222-2222-4222-8222-000000000004', 250, 1500),
  ('55555555-5555-4555-8555-000000000403', '22222222-2222-4222-8222-000000000004', 500, 2000),
  ('55555555-5555-4555-8555-000000000404', '22222222-2222-4222-8222-000000000004', 1000, 3000),
  ('55555555-5555-4555-8555-000000000501', '22222222-2222-4222-8222-000000000005', 100, 1000),
  ('55555555-5555-4555-8555-000000000502', '22222222-2222-4222-8222-000000000005', 250, 1500),
  ('55555555-5555-4555-8555-000000000503', '22222222-2222-4222-8222-000000000005', 500, 2000),
  ('55555555-5555-4555-8555-000000000504', '22222222-2222-4222-8222-000000000005', 1000, 3000),
  ('55555555-5555-4555-8555-000000000601', '22222222-2222-4222-8222-000000000006', 100, 1000),
  ('55555555-5555-4555-8555-000000000602', '22222222-2222-4222-8222-000000000006', 250, 1500),
  ('55555555-5555-4555-8555-000000000603', '22222222-2222-4222-8222-000000000006', 500, 2000),
  ('55555555-5555-4555-8555-000000000604', '22222222-2222-4222-8222-000000000006', 1000, 3000)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Templates: three per product. Positions are fractions of the safe area.
-- ---------------------------------------------------------------------------

insert into public.templates (id, product_id, name, group_name, design, thumbnail_path, active) values
(
  '66666666-6666-4666-8666-000000000101',
  '22222222-2222-4222-8222-000000000001',
  'Wordmark',
  'Labels',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":"#FFFFFF"},"elements":[{"id":"title","name":"Title","type":"text","text":"YOUR BRAND","x":0.08,"y":0.35,"w":0.84,"h":0.3,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":8,"maxPt":48,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/labels-wordmark.png',
  true
),
(
  '66666666-6666-4666-8666-000000000102',
  '22222222-2222-4222-8222-000000000001',
  'Round badge',
  'Labels',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"ellipse"},"background":{"colour":"#EEF0EF"},"elements":[{"id":"title","name":"Title","type":"text","text":"BATCH 01","x":0.15,"y":0.38,"w":0.7,"h":0.24,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":8,"maxPt":36,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/labels-badge.png',
  true
),
(
  '66666666-6666-4666-8666-000000000103',
  '22222222-2222-4222-8222-000000000001',
  'Address line',
  'Labels',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rounded","radius":0.08},"background":{"colour":"#FFFFFF"},"elements":[{"id":"line","name":"Line","type":"text","text":"RETURN ADDRESS","x":0.08,"y":0.4,"w":0.84,"h":0.2,"rotation":0,"fontId":"ibm-plex-sans","colour":"#16191A","align":"left","fit":{"minPt":6,"maxPt":18,"tracking":0,"minTracking":-0.02}}]}'::jsonb,
  'templates/labels-address.png',
  true
),
(
  '66666666-6666-4666-8666-000000000201',
  '22222222-2222-4222-8222-000000000002',
  'Classic bib',
  'Race',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":"#FFFFFF"},"elements":[{"id":"number","name":"Number","type":"text","text":"1042","field":"number","x":0.1,"y":0.22,"w":0.8,"h":0.5,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":60,"maxPt":400,"tracking":0,"minTracking":-0.04}},{"id":"name","name":"Name","type":"text","text":"NAME","field":"name","x":0.1,"y":0.74,"w":0.8,"h":0.14,"rotation":0,"fontId":"ibm-plex-sans","colour":"#16191A","align":"centre","fit":{"minPt":10,"maxPt":28,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/race-classic.png',
  true
),
(
  '66666666-6666-4666-8666-000000000202',
  '22222222-2222-4222-8222-000000000002',
  'Event header',
  'Race',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":"#FFFFFF"},"elements":[{"id":"event","name":"Event","type":"text","text":"EVENT NAME","x":0.1,"y":0.08,"w":0.8,"h":0.12,"rotation":0,"fontId":"ibm-plex-sans","colour":"#566063","align":"centre","fit":{"minPt":8,"maxPt":18,"tracking":0,"minTracking":-0.02}},{"id":"number","name":"Number","type":"text","text":"7","field":"number","x":0.1,"y":0.24,"w":0.8,"h":0.58,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":60,"maxPt":400,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/race-header.png',
  true
),
(
  '66666666-6666-4666-8666-000000000203',
  '22222222-2222-4222-8222-000000000002',
  'Name only',
  'Race',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":"#EEF0EF"},"elements":[{"id":"name","name":"Name","type":"text","text":"ALEXANDRA","field":"name","x":0.08,"y":0.35,"w":0.84,"h":0.3,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":18,"maxPt":72,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/race-name.png',
  true
),
(
  '66666666-6666-4666-8666-000000000301',
  '22222222-2222-4222-8222-000000000003',
  'Board number',
  'MTB',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rounded","radius":0.06},"background":{"colour":"#FFFFFF"},"elements":[{"id":"number","name":"Number","type":"text","text":"88","field":"number","x":0.12,"y":0.2,"w":0.76,"h":0.6,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":48,"maxPt":280,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/mtb-number.png',
  true
),
(
  '66666666-6666-4666-8666-000000000302',
  '22222222-2222-4222-8222-000000000003',
  'Board name',
  'MTB',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":"#FFFFFF"},"elements":[{"id":"number","name":"Number","type":"text","text":"12","field":"number","x":0.12,"y":0.12,"w":0.76,"h":0.5,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":48,"maxPt":240,"tracking":0,"minTracking":-0.04}},{"id":"name","name":"Name","type":"text","text":"RIDER","field":"name","x":0.12,"y":0.66,"w":0.76,"h":0.16,"rotation":0,"fontId":"ibm-plex-sans","colour":"#16191A","align":"centre","fit":{"minPt":10,"maxPt":24,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/mtb-name.png',
  true
),
(
  '66666666-6666-4666-8666-000000000303',
  '22222222-2222-4222-8222-000000000003',
  'Category strip',
  'MTB',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":"#EEF0EF"},"elements":[{"id":"cat","name":"Category","type":"text","text":"OPEN","x":0.1,"y":0.08,"w":0.8,"h":0.12,"rotation":0,"fontId":"ibm-plex-sans","colour":"#566063","align":"centre","fit":{"minPt":8,"maxPt":16,"tracking":0,"minTracking":-0.02}},{"id":"number","name":"Number","type":"text","text":"201","field":"number","x":0.1,"y":0.24,"w":0.8,"h":0.6,"rotation":0,"fontId":"jost-bold","colour":"#16191A","align":"centre","fit":{"minPt":48,"maxPt":260,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/mtb-category.png',
  true
),
(
  '66666666-6666-4666-8666-000000000401',
  '22222222-2222-4222-8222-000000000004',
  'Address stamp',
  'Stamps',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":null},"elements":[{"id":"line1","name":"Line 1","type":"text","text":"DIGITAL HEROES","x":0.08,"y":0.2,"w":0.84,"h":0.28,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":6,"maxPt":18,"tracking":0,"minTracking":-0.02}},{"id":"line2","name":"Line 2","type":"text","text":"MANCHESTER","x":0.08,"y":0.52,"w":0.84,"h":0.22,"rotation":0,"fontId":"ibm-plex-sans","colour":"#000000","align":"centre","fit":{"minPt":6,"maxPt":14,"tracking":0,"minTracking":-0.02}}]}'::jsonb,
  'templates/stamp-address.png',
  true
),
(
  '66666666-6666-4666-8666-000000000402',
  '22222222-2222-4222-8222-000000000004',
  'Round seal',
  'Stamps',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"ellipse"},"background":{"colour":null},"elements":[{"id":"seal","name":"Seal","type":"text","text":"APPROVED","x":0.12,"y":0.38,"w":0.76,"h":0.24,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":6,"maxPt":16,"tracking":0,"minTracking":-0.02}}]}'::jsonb,
  'templates/stamp-seal.png',
  true
),
(
  '66666666-6666-4666-8666-000000000403',
  '22222222-2222-4222-8222-000000000004',
  'Initials',
  'Stamps',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rounded","radius":0.1},"background":{"colour":null},"elements":[{"id":"init","name":"Initials","type":"text","text":"DH","x":0.15,"y":0.25,"w":0.7,"h":0.5,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":10,"maxPt":48,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/stamp-initials.png',
  true
),
(
  '66666666-6666-4666-8666-000000000501',
  '22222222-2222-4222-8222-000000000005',
  'Winner plate',
  'Trophies',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":null},"elements":[{"id":"title","name":"Title","type":"text","text":"WINNER","x":0.08,"y":0.12,"w":0.84,"h":0.22,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":8,"maxPt":20,"tracking":0,"minTracking":-0.02}},{"id":"name","name":"Name","type":"text","text":"NAME","field":"name","x":0.08,"y":0.42,"w":0.84,"h":0.36,"rotation":0,"fontId":"ibm-plex-sans","colour":"#000000","align":"centre","fit":{"minPt":8,"maxPt":22,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/trophy-winner.png',
  true
),
(
  '66666666-6666-4666-8666-000000000502',
  '22222222-2222-4222-8222-000000000005',
  'Place plate',
  'Trophies',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rounded","radius":0.08},"background":{"colour":null},"elements":[{"id":"place","name":"Place","type":"text","text":"1ST","field":"place","x":0.1,"y":0.15,"w":0.8,"h":0.35,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":10,"maxPt":28,"tracking":0,"minTracking":-0.02}},{"id":"name","name":"Name","type":"text","text":"NAME","field":"name","x":0.1,"y":0.55,"w":0.8,"h":0.28,"rotation":0,"fontId":"ibm-plex-sans","colour":"#000000","align":"centre","fit":{"minPt":8,"maxPt":18,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/trophy-place.png',
  true
),
(
  '66666666-6666-4666-8666-000000000503',
  '22222222-2222-4222-8222-000000000005',
  'Event plate',
  'Trophies',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":null},"elements":[{"id":"event","name":"Event","type":"text","text":"EVENT","x":0.08,"y":0.18,"w":0.84,"h":0.22,"rotation":0,"fontId":"ibm-plex-sans","colour":"#000000","align":"centre","fit":{"minPt":6,"maxPt":14,"tracking":0,"minTracking":-0.02}},{"id":"year","name":"Year","type":"text","text":"2026","x":0.08,"y":0.5,"w":0.84,"h":0.28,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":10,"maxPt":28,"tracking":0,"minTracking":-0.02}}]}'::jsonb,
  'templates/trophy-event.png',
  true
),
(
  '66666666-6666-4666-8666-000000000601',
  '22222222-2222-4222-8222-000000000006',
  'Cut plaque',
  'Laser',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rect"},"background":{"colour":null},"elements":[{"id":"title","name":"Title","type":"text","text":"STUDIO","x":0.1,"y":0.35,"w":0.8,"h":0.3,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":10,"maxPt":48,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/laser-plaque.png',
  true
),
(
  '66666666-6666-4666-8666-000000000602',
  '22222222-2222-4222-8222-000000000006',
  'Round tag',
  'Laser',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"ellipse"},"background":{"colour":null},"elements":[{"id":"tag","name":"Tag","type":"text","text":"No. 4","x":0.18,"y":0.38,"w":0.64,"h":0.24,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":8,"maxPt":28,"tracking":0,"minTracking":-0.02}}]}'::jsonb,
  'templates/laser-tag.png',
  true
),
(
  '66666666-6666-4666-8666-000000000603',
  '22222222-2222-4222-8222-000000000006',
  'Corner mark',
  'Laser',
  '{"schema":1,"trim":{"w":1,"h":1,"shape":"rounded","radius":0.04},"background":{"colour":null},"elements":[{"id":"mark","name":"Mark","type":"text","text":"DH","x":0.2,"y":0.3,"w":0.6,"h":0.4,"rotation":0,"fontId":"jost-bold","colour":"#000000","align":"centre","fit":{"minPt":12,"maxPt":64,"tracking":0,"minTracking":-0.04}}]}'::jsonb,
  'templates/laser-mark.png',
  true
)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Gallery: engine samples, labelled as such (D-13). PNGs live in public/gallery/.
-- ---------------------------------------------------------------------------

insert into public.gallery_items (id, division_id, title, image_path, specs, is_sample, sort_order) values
  ('77777777-7777-4777-8777-000000000001', '11111111-1111-4111-8111-000000000001', 'Sample work: 50 mm vinyl label', 'gallery/labels-50.png', '{"sizeMm":"50 × 50","material":"White vinyl","widthMm":50,"heightMm":50,"shape":"ellipse","productSlug":"labels-stickers","materialId":"33333333-3333-4333-8333-000000000101","quantity":1}'::jsonb, true, 1),
  ('77777777-7777-4777-8777-000000000002', '11111111-1111-4111-8111-000000000002', 'Sample work: A5 race number', 'gallery/race-a5.png', '{"sizeMm":"210 × 148","material":"Tyvek","widthMm":210,"heightMm":148,"shape":"rect","productSlug":"race-event-numbers","materialId":"33333333-3333-4333-8333-000000000201","quantity":1}'::jsonb, true, 2),
  ('77777777-7777-4777-8777-000000000003', '11111111-1111-4111-8111-000000000003', 'Sample work: MTB board', 'gallery/mtb-200.png', '{"sizeMm":"200 × 180","material":"Corrugated plastic","widthMm":200,"heightMm":180,"shape":"rounded","productSlug":"mtb-boards","materialId":"33333333-3333-4333-8333-000000000301","quantity":1}'::jsonb, true, 3),
  ('77777777-7777-4777-8777-000000000004', '11111111-1111-4111-8111-000000000004', 'Sample work: address stamp', 'gallery/stamp-60.png', '{"sizeMm":"60 × 40","material":"Rubber die","widthMm":60,"heightMm":40,"shape":"rect","productSlug":"stamps","materialId":"33333333-3333-4333-8333-000000000401","quantity":1}'::jsonb, true, 4),
  ('77777777-7777-4777-8777-000000000005', '11111111-1111-4111-8111-000000000005', 'Sample work: trophy plate', 'gallery/trophy-80.png', '{"sizeMm":"80 × 40","material":"Brushed gold laminate","widthMm":80,"heightMm":40,"shape":"rect","productSlug":"trophies","materialId":"33333333-3333-4333-8333-000000000501","quantity":1}'::jsonb, true, 5),
  ('77777777-7777-4777-8777-000000000006', '11111111-1111-4111-8111-000000000006', 'Sample work: laser plaque', 'gallery/laser-150.png', '{"sizeMm":"150 × 100","material":"Birch plywood 3 mm","widthMm":150,"heightMm":100,"shape":"rect","productSlug":"laser-cut-work","materialId":"33333333-3333-4333-8333-000000000601","quantity":1}'::jsonb, true, 6)
on conflict (id) do update set
  title = excluded.title,
  image_path = excluded.image_path,
  specs = excluded.specs,
  is_sample = excluded.is_sample,
  sort_order = excluded.sort_order;

-- Promote an admin after they sign up (do not store passwords in this repo):
--   update public.profiles set role = 'admin' where id = '<auth user uuid>';
