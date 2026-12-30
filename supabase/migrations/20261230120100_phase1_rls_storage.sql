-- Phase 1 RLS and storage. SPEC §4, §5.3.
-- Customers read rows for accounts they belong to. They have no policy on
-- print_runs, print_files, webhook_events, or settings.
-- Money, stage, and proof writes go through server services (service role).

-- ---------------------------------------------------------------------------
-- Table privileges: start from a closed grant, then open what RLS will filter.
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'accounts', 'account_members',
    'divisions', 'products', 'materials', 'product_options', 'price_tiers',
    'templates', 'gallery_items',
    'orders', 'jobs', 'job_events', 'saved_designs', 'assets',
    'proofs', 'proof_decisions', 'print_runs', 'print_files',
    'payments', 'webhook_events', 'invoices', 'email_log', 'settings'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end;
$$;

grant select on table public.divisions to anon, authenticated;
grant select on table public.products to anon, authenticated;
grant select on table public.materials to anon, authenticated;
grant select on table public.product_options to anon, authenticated;
grant select on table public.price_tiers to anon, authenticated;
grant select on table public.templates to anon, authenticated;
grant select on table public.gallery_items to anon, authenticated;

grant select on table public.profiles to authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;

grant select on table public.accounts to authenticated;
grant update (name, billing_address, vat_number) on table public.accounts to authenticated;

grant select on table public.account_members to authenticated;

grant select on table public.orders to authenticated;
grant select on table public.jobs to authenticated;
grant select on table public.job_events to authenticated;
grant select on table public.proofs to authenticated;
grant select on table public.proof_decisions to authenticated;
grant select on table public.payments to authenticated;
grant select on table public.invoices to authenticated;

grant select, insert, update, delete on table public.saved_designs to authenticated;
grant select, insert on table public.assets to authenticated;

-- Admins manage catalogue and users through the service role after requireAdmin().
-- Direct client writes of role/status stay closed for authenticated.

-- ---------------------------------------------------------------------------
-- Catalogue: visitors may read active rows
-- ---------------------------------------------------------------------------

create policy divisions_select_active
  on public.divisions for select to anon, authenticated
  using (active = true or public.is_admin());

create policy products_select_active
  on public.products for select to anon, authenticated
  using (active = true or public.is_admin());

create policy materials_select_active
  on public.materials for select to anon, authenticated
  using (active = true or public.is_admin());

create policy product_options_select_active
  on public.product_options for select to anon, authenticated
  using (active = true or public.is_admin());

create policy price_tiers_select
  on public.price_tiers for select to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.products p
      where p.id = price_tiers.product_id and p.active = true
    )
  );

create policy templates_select_active
  on public.templates for select to anon, authenticated
  using (active = true or public.is_admin());

create policy gallery_items_select
  on public.gallery_items for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- People
-- ---------------------------------------------------------------------------

create policy profiles_select_own_or_admin
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_update_own
  on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

create policy accounts_select_member_or_admin
  on public.accounts for select to authenticated
  using (public.is_member(id) or public.is_admin());

create policy accounts_update_member
  on public.accounts for update to authenticated
  using (public.is_member(id) or public.is_admin())
  with check (public.is_member(id) or public.is_admin());

create policy account_members_select
  on public.account_members for select to authenticated
  using (public.is_member(account_id) or public.is_admin());

-- ---------------------------------------------------------------------------
-- Orders and jobs: members read; writes stay on the server
-- ---------------------------------------------------------------------------

create policy orders_select_member_or_admin
  on public.orders for select to authenticated
  using (public.is_member(account_id) or public.is_admin());

create policy jobs_select_member_or_admin
  on public.jobs for select to authenticated
  using (
    public.is_admin()
    or public.is_member(public.account_id_for_job(id))
  );

create policy job_events_select_member_or_admin
  on public.job_events for select to authenticated
  using (
    public.is_admin()
    or public.is_member(public.account_id_for_job(job_id))
  );

create policy proofs_select_member_or_admin
  on public.proofs for select to authenticated
  using (
    public.is_admin()
    or public.is_member(public.account_id_for_job(job_id))
  );

create policy proof_decisions_select_member_or_admin
  on public.proof_decisions for select to authenticated
  using (
    public.is_admin()
    or public.is_member(public.account_id_for_proof(proof_id))
  );

create policy payments_select_member_or_admin
  on public.payments for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = payments.order_id and public.is_member(o.account_id)
    )
  );

create policy invoices_select_member_or_admin
  on public.invoices for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = invoices.order_id and public.is_member(o.account_id)
    )
  );

create policy saved_designs_select
  on public.saved_designs for select to authenticated
  using (public.is_member(account_id) or public.is_admin());

create policy saved_designs_insert
  on public.saved_designs for insert to authenticated
  with check (public.is_member(account_id) or public.is_admin());

create policy saved_designs_update
  on public.saved_designs for update to authenticated
  using (public.is_member(account_id) or public.is_admin())
  with check (public.is_member(account_id) or public.is_admin());

create policy saved_designs_delete
  on public.saved_designs for delete to authenticated
  using (public.is_member(account_id) or public.is_admin());

create policy assets_select
  on public.assets for select to authenticated
  using (public.is_member(account_id) or public.is_admin());

create policy assets_insert
  on public.assets for insert to authenticated
  with check (public.is_member(account_id) or public.is_admin());

-- No policies for print_runs, print_files, webhook_events, settings, email_log:
-- authenticated/anon cannot see them. The service role bypasses RLS.

-- ---------------------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-media', 'public-media', true, 52428800, null),
  ('artwork', 'artwork', false, 26214400, null),
  ('proofs', 'proofs', false, 52428800, null),
  ('invoices', 'invoices', false, 52428800, null),
  ('production', 'production', false, 52428800, null)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit;

-- Path convention: first folder is the account uuid, except production
-- (order number) and public-media (catalogue paths). Generated ids, never
-- user filenames (SPEC §14.2).

create policy public_media_read
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'public-media');

create policy public_media_admin_write
  on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and public.is_admin());

create policy public_media_admin_update
  on storage.objects for update to authenticated
  using (bucket_id = 'public-media' and public.is_admin())
  with check (bucket_id = 'public-media' and public.is_admin());

create policy public_media_admin_delete
  on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and public.is_admin());

create policy artwork_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'artwork'
    and (
      public.is_admin()
      or public.is_member(((storage.foldername(name))[1])::uuid)
    )
  );

create policy artwork_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'artwork'
    and (
      public.is_admin()
      or public.is_member(((storage.foldername(name))[1])::uuid)
    )
  );

create policy proofs_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'proofs'
    and (
      public.is_admin()
      or public.is_member(((storage.foldername(name))[1])::uuid)
    )
  );

create policy invoices_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'invoices'
    and (
      public.is_admin()
      or public.is_member(((storage.foldername(name))[1])::uuid)
    )
  );

create policy production_admin_only
  on storage.objects for select to authenticated
  using (bucket_id = 'production' and public.is_admin());

create policy production_admin_insert
  on storage.objects for insert to authenticated
  with check (bucket_id = 'production' and public.is_admin());

create policy production_admin_update
  on storage.objects for update to authenticated
  using (bucket_id = 'production' and public.is_admin())
  with check (bucket_id = 'production' and public.is_admin());
