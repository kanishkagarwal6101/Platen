-- Phase 5: lock a draft order while Razorpay Checkout is open (SPEC §9.3).
-- No new tables. Existing RLS on orders still applies.

alter table public.orders
  add column if not exists checkout_locked_until timestamptz,
  add column if not exists checkout_provider_order_id text;
