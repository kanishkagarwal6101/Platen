-- SPEC §9.4: the Razorpay GBP test was refused because this merchant accepts
-- domestic Indian cards only. Switch to INR and multiply every rate and setup
-- fee by 100. The pricing formula does not change. Safe to re-run: the multiply
-- happens only while currency is still GBP.

do $$
declare
  current_currency text;
begin
  select value #>> '{}' into current_currency
  from public.settings
  where key = 'currency';

  if current_currency is distinct from 'GBP' then
    return;
  end if;

  update public.products
  set config = jsonb_set(
    jsonb_set(
      config,
      '{setupFee}',
      to_jsonb(((config ->> 'setupFee')::bigint) * 100)
    ),
    '{baseRate}',
    to_jsonb(((config ->> 'baseRate')::bigint) * 100)
  );

  update public.materials
  set rate_per_cm2 = rate_per_cm2 * 100;

  update public.product_options
  set price_per_unit = price_per_unit * 100;

  update public.settings
  set value = '"INR"'::jsonb
  where key = 'currency';
end $$;
