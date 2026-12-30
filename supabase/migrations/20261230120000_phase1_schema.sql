-- Phase 1 schema: SPEC §5. Full data model so later phases do not reshape tables.
-- Money is integer minor units. Geometry in jsonb is millimetres.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Sequences for human-readable numbers
-- ---------------------------------------------------------------------------

create sequence if not exists public.order_number_seq;
create sequence if not exists public.invoice_number_seq;

create or replace function public.next_order_number()
returns text
language plpgsql
as $$
begin
  -- DH + two-digit year keeps filenames stable for a calendar year (SPEC §8.3).
  return 'DH' || to_char(timezone('utc', now()), 'YY') || '-' ||
    lpad(nextval('public.order_number_seq')::text, 5, '0');
end;
$$;

create or replace function public.next_invoice_number()
returns text
language plpgsql
as $$
begin
  return 'INV-' || to_char(timezone('utc', now()), 'YY') || '-' ||
    lpad(nextval('public.invoice_number_seq')::text, 5, '0');
end;
$$;

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  status text not null default 'active' check (status in ('active', 'disabled')),
  created_at timestamptz not null default now()
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null check (type in ('personal', 'business')),
  billing_address jsonb,
  vat_number text,
  created_at timestamptz not null default now()
);

create table public.account_members (
  account_id uuid not null references public.accounts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (account_id, user_id)
);

create index account_members_user_id_idx on public.account_members (user_id);

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------

create table public.divisions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  code text not null unique,
  description text not null default '',
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id),
  slug text not null unique,
  name text not null,
  config jsonb not null,
  config_version integer not null default 1 check (config_version >= 1),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index products_division_id_idx on public.products (division_id);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,
  rate_per_cm2 integer not null check (rate_per_cm2 >= 0),
  swatch text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index materials_product_id_idx on public.materials (product_id);

create table public.product_options (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  group_key text not null,
  label text not null,
  price_per_unit integer not null default 0 check (price_per_unit >= 0),
  is_default boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index product_options_product_id_idx on public.product_options (product_id);

create table public.price_tiers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  min_qty integer not null check (min_qty >= 1),
  discount_bp integer not null check (discount_bp >= 0 and discount_bp <= 9000),
  created_at timestamptz not null default now(),
  unique (product_id, min_qty)
);

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null,
  group_name text not null,
  design jsonb not null,
  thumbnail_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index templates_product_id_idx on public.templates (product_id);

create table public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions (id),
  title text not null,
  image_path text not null,
  specs jsonb not null default '{}'::jsonb,
  is_sample boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index gallery_items_division_id_idx on public.gallery_items (division_id);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default public.next_order_number(),
  account_id uuid not null references public.accounts (id),
  placed_by uuid not null references public.profiles (id),
  status text not null default 'draft' check (status in ('draft', 'paid', 'cancelled')),
  currency text not null,
  net_minor integer not null default 0 check (net_minor >= 0),
  vat_minor integer not null default 0 check (vat_minor >= 0),
  delivery_minor integer not null default 0 check (delivery_minor >= 0),
  gross_minor integer not null default 0 check (gross_minor >= 0),
  billing jsonb,
  delivery jsonb,
  reordered_from uuid references public.orders (id),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index orders_account_id_idx on public.orders (account_id);
create unique index orders_one_draft_per_account_idx
  on public.orders (account_id)
  where status = 'draft';
create index orders_order_number_trgm_idx
  on public.orders using gin (order_number gin_trgm_ops);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  job_no integer not null check (job_no >= 1),
  product_id uuid not null references public.products (id),
  config jsonb not null,
  quantity integer not null check (quantity >= 1),
  price_snapshot jsonb not null,
  net_minor integer not null default 0 check (net_minor >= 0),
  vat_minor integer not null default 0 check (vat_minor >= 0),
  gross_minor integer not null default 0 check (gross_minor >= 0),
  artwork_source text not null check (artwork_source in ('designer', 'upload')),
  working_design jsonb,
  stage text not null default 'quote' check (
    stage in ('quote', 'order', 'artwork', 'proof', 'production', 'completed')
  ),
  files_status text not null default 'locked' check (
    files_status in ('locked', 'generating', 'ready', 'failed')
  ),
  needs_staff_check boolean not null default false,
  due_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, job_no)
);

create index jobs_stage_created_at_idx on public.jobs (stage, created_at);
create index jobs_product_id_idx on public.jobs (product_id);
create index jobs_order_id_idx on public.jobs (order_id);

create table public.job_events (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  actor_id uuid references public.profiles (id),
  type text not null,
  from_stage text,
  to_stage text,
  note text,
  meta jsonb,
  created_at timestamptz not null default now()
);

create index job_events_job_id_idx on public.job_events (job_id);

create table public.proofs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  version integer not null check (version >= 1),
  snapshot jsonb not null,
  snapshot_hash text not null,
  preview_paths jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'changes_requested', 'superseded')
  ),
  created_by uuid references public.profiles (id),
  note text,
  created_at timestamptz not null default now(),
  unique (job_id, version)
);

create unique index proofs_one_approved_per_job_idx
  on public.proofs (job_id)
  where status = 'approved';

create table public.saved_designs (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  product_id uuid not null references public.products (id),
  name text not null,
  config jsonb not null,
  design jsonb not null,
  readiness_score integer check (readiness_score is null or (readiness_score >= 0 and readiness_score <= 100)),
  source_proof_id uuid references public.proofs (id),
  thumbnail_path text,
  created_at timestamptz not null default now()
);

create index saved_designs_account_id_idx on public.saved_designs (account_id);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  job_id uuid references public.jobs (id) on delete set null,
  kind text not null check (kind in ('logo', 'artwork', 'csv')),
  path text not null,
  mime text not null,
  bytes integer not null check (bytes >= 0),
  width_px integer,
  height_px integer,
  sha256 text,
  created_at timestamptz not null default now()
);

create index assets_account_id_idx on public.assets (account_id);
create index assets_job_id_idx on public.assets (job_id);

-- ---------------------------------------------------------------------------
-- Proofs and files
-- ---------------------------------------------------------------------------

create table public.proof_decisions (
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references public.proofs (id) on delete cascade,
  decision text not null check (decision in ('approved', 'changes_requested', 'carried_over')),
  decided_by uuid not null references public.profiles (id),
  decided_at timestamptz not null default now(),
  comment text,
  snapshot_hash text not null,
  ip text,
  original_decision_id uuid references public.proof_decisions (id),
  created_at timestamptz not null default now()
);

create index proof_decisions_proof_id_idx on public.proof_decisions (proof_id);

create table public.print_runs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  proof_id uuid not null references public.proofs (id),
  status text not null default 'queued' check (status in ('queued', 'running', 'ready', 'failed')),
  rows_total integer not null default 1 check (rows_total >= 1),
  rows_done integer not null default 0 check (rows_done >= 0),
  lease_until timestamptz,
  error text,
  created_at timestamptz not null default now()
);

create index print_runs_job_id_idx on public.print_runs (job_id);

create table public.print_files (
  id uuid primary key default gen_random_uuid(),
  print_run_id uuid not null references public.print_runs (id) on delete cascade,
  row_no integer,
  kind text not null check (kind in ('pdf', 'png')),
  path text not null,
  filename text not null,
  bytes integer not null check (bytes >= 0),
  sha256 text,
  created_at timestamptz not null default now()
);

create index print_files_print_run_id_idx on public.print_files (print_run_id);

-- ---------------------------------------------------------------------------
-- Money and messages
-- ---------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id),
  provider text not null,
  provider_order_id text unique,
  provider_payment_id text unique,
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null,
  status text not null,
  created_at timestamptz not null default now()
);

create index payments_order_id_idx on public.payments (order_id);

create table public.webhook_events (
  provider text not null,
  event_id text not null,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (provider, event_id)
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id),
  invoice_number text not null unique default public.next_invoice_number(),
  issued_at timestamptz not null default now(),
  data jsonb not null,
  pdf_path text,
  created_at timestamptz not null default now()
);

create table public.email_log (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  template text not null,
  order_id uuid references public.orders (id),
  job_id uuid references public.jobs (id),
  dedupe_key text not null unique,
  status text not null,
  error text,
  created_at timestamptz not null default now()
);

create table public.settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now()
);

create index profiles_full_name_trgm_idx
  on public.profiles using gin (full_name gin_trgm_ops);
create index accounts_name_trgm_idx
  on public.accounts using gin (name gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- Access helpers (SPEC §5.3)
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and status = 'active'
  );
$$;

create or replace function public.is_member(p_account_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.account_members m
    join public.profiles p on p.id = m.user_id
    where m.account_id = p_account_id
      and m.user_id = auth.uid()
      and p.status = 'active'
  );
$$;

create or replace function public.account_id_for_job(p_job_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select o.account_id
  from public.jobs j
  join public.orders o on o.id = j.order_id
  where j.id = p_job_id;
$$;

create or replace function public.account_id_for_proof(p_proof_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select o.account_id
  from public.proofs pr
  join public.jobs j on j.id = pr.job_id
  join public.orders o on o.id = j.order_id
  where pr.id = p_proof_id;
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_member(uuid) from public;
revoke all on function public.account_id_for_job(uuid) from public;
revoke all on function public.account_id_for_proof(uuid) from public;
grant execute on function public.is_admin() to authenticated, anon;
grant execute on function public.is_member(uuid) to authenticated, anon;
grant execute on function public.account_id_for_job(uuid) to authenticated, anon;
grant execute on function public.account_id_for_proof(uuid) to authenticated, anon;

-- ---------------------------------------------------------------------------
-- Signup: profile + personal account + owner membership
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_account_id uuid;
  display_name text;
begin
  display_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'Personal');

  insert into public.profiles (id, full_name, role, status)
  values (new.id, display_name, 'customer', 'active');

  insert into public.accounts (name, type)
  values (display_name, 'personal')
  returning id into new_account_id;

  insert into public.account_members (account_id, user_id, role)
  values (new_account_id, new.id, 'owner');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Append-only and immutability
-- ---------------------------------------------------------------------------

create or replace function public.reject_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception '% is append-only', tg_table_name;
end;
$$;

create trigger job_events_append_only
  before update or delete on public.job_events
  for each row execute function public.reject_mutation();

create trigger proof_decisions_append_only
  before update or delete on public.proof_decisions
  for each row execute function public.reject_mutation();

create or replace function public.protect_proof_snapshot()
returns trigger
language plpgsql
as $$
begin
  if new.snapshot is distinct from old.snapshot
     or new.snapshot_hash is distinct from old.snapshot_hash then
    raise exception 'proofs.snapshot and snapshot_hash cannot change after insert';
  end if;
  return new;
end;
$$;

create trigger proofs_snapshot_immutable
  before update on public.proofs
  for each row execute function public.protect_proof_snapshot();

-- Customers cannot write role/status (column grants). This trigger also stops
-- an admin from removing their own admin role or disabling themselves.
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    if new.id = auth.uid() and old.role = 'admin' then
      if new.role is distinct from 'admin' then
        raise exception 'an admin cannot remove their own admin role';
      end if;
      if new.status is distinct from 'active' then
        raise exception 'an admin cannot disable themselves';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_protect_privileges
  before update on public.profiles
  for each row execute function public.protect_profile_privileges();
