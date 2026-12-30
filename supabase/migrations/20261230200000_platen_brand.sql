-- Customer-facing shop name. Safe to re-run: only rewrites the seeded Digital Heroes label.

update public.settings
set value = jsonb_set(
  jsonb_set(value, '{name}', '"Platen"'::jsonb),
  '{legalName}',
  '"Platen Print Ltd"'::jsonb
)
where key = 'business'
  and value ->> 'name' = 'Digital Heroes';

-- The seeded stamp template carried the old name as its placeholder text.
update public.templates
set design = replace(
  replace(design::text, 'DIGITAL HEROES', 'PLATEN'),
  'MANCHESTER',
  'PRINT STUDIO'
)::jsonb
where design::text like '%DIGITAL HEROES%';
