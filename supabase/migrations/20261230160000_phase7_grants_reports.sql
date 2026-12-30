-- Phase 7: service_role table grants and a paid-order report function.
-- RLS still applies to anon/authenticated. The service role bypasses RLS but
-- still needs GRANT or PostgREST returns 42501.

grant usage on schema public to service_role;

grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;

-- Paid-order report (SPEC §11). Counts paid orders only, filtered by paid_at.
create or replace function public.admin_paid_report(from_ts timestamptz, to_ts timestamptz)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with paid as (
    select o.id, o.paid_at
    from public.orders o
    where o.status = 'paid'
      and o.paid_at >= from_ts
      and o.paid_at <= to_ts
  ),
  job_rows as (
    select
      j.id,
      j.order_id,
      j.net_minor,
      j.gross_minor,
      j.stage,
      p.name as product_name,
      d.name as division_name
    from public.jobs j
    join paid on paid.id = j.order_id
    join public.products p on p.id = j.product_id
    join public.divisions d on d.id = p.division_id
  )
  select jsonb_build_object(
    'orderCount', (select count(*) from paid),
    'jobCount', (select count(*) from job_rows),
    'netMinor', coalesce((select sum(net_minor) from job_rows), 0),
    'grossMinor', coalesce((select sum(gross_minor) from job_rows), 0),
    'completedJobs', (select count(*) from job_rows where stage = 'completed'),
    'families', coalesce((
      select jsonb_agg(row_to_json(f) order by f.division_name)
      from (
        select
          division_name,
          count(distinct order_id) as orders,
          count(*) as jobs,
          coalesce(sum(net_minor), 0) as net_minor,
          coalesce(sum(gross_minor), 0) as gross_minor,
          count(*) filter (where stage = 'completed') as completed
        from job_rows
        group by division_name
      ) f
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.admin_paid_report(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_paid_report(timestamptz, timestamptz) to service_role;
