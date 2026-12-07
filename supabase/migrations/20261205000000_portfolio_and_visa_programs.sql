-- Admin-managed company portfolio and visa programs. Apply after migrations through
-- 20261204020000_package_hotel_room_pricing.sql. No existing content is removed.

alter table public.travel_packages
  add column if not exists visa_country varchar(120) not null default '',
  add column if not exists visa_type varchar(120) not null default '',
  add column if not exists visa_processing_days smallint,
  add column if not exists visa_requirements text[] not null default '{}';

do $migration$
declare constraint_row record;
begin
  for constraint_row in
    select conname from pg_constraint
    where conrelid = 'public.travel_packages'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%package_type%'
  loop
    execute format('alter table public.travel_packages drop constraint %I', constraint_row.conname);
  end loop;
end
$migration$;

alter table public.travel_packages
  add constraint travel_packages_type_supported_check
  check (package_type in ('hajj','umrah','domestic_trip','international_trip','visa'));
alter table public.travel_packages
  drop constraint if exists travel_packages_visa_processing_days_check;
alter table public.travel_packages
  add constraint travel_packages_visa_processing_days_check
  check (visa_processing_days is null or visa_processing_days between 1 and 365);

create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  title varchar(180) not null default '',
  description text not null default '',
  image_url text not null,
  alt_text varchar(180) not null default '',
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint portfolio_items_title_length check (char_length(title) <= 180),
  constraint portfolio_items_alt_length check (char_length(alt_text) <= 180),
  constraint portfolio_items_sort_order_nonnegative check (sort_order >= 0)
);

create index if not exists portfolio_items_tenant_published_idx
  on public.portfolio_items(tenant_id, is_published, sort_order, created_at desc);
alter table public.portfolio_items enable row level security;
revoke all on public.portfolio_items from public, anon, authenticated;
grant select, insert, update, delete on public.portfolio_items to authenticated;
grant select, insert, update, delete on public.portfolio_items to service_role;

drop policy if exists portfolio_items_member_read on public.portfolio_items;
create policy portfolio_items_member_read on public.portfolio_items
  for select to authenticated
  using (private.has_tenant_role(tenant_id, array['owner','admin','editor','staff']));
drop policy if exists portfolio_items_editor_insert on public.portfolio_items;
create policy portfolio_items_editor_insert on public.portfolio_items
  for insert to authenticated
  with check (private.has_tenant_role(tenant_id, array['owner','admin','editor']));
drop policy if exists portfolio_items_editor_update on public.portfolio_items;
create policy portfolio_items_editor_update on public.portfolio_items
  for update to authenticated
  using (private.has_tenant_role(tenant_id, array['owner','admin','editor']))
  with check (private.has_tenant_role(tenant_id, array['owner','admin','editor']));
drop policy if exists portfolio_items_editor_delete on public.portfolio_items;
create policy portfolio_items_editor_delete on public.portfolio_items
  for delete to authenticated
  using (private.has_tenant_role(tenant_id, array['owner','admin','editor']));

drop trigger if exists portfolio_items_set_updated_at on public.portfolio_items;
create trigger portfolio_items_set_updated_at before update on public.portfolio_items
  for each row execute function public.set_updated_at();

-- Public content is fetched server-side using the service role, scoped by tenant.
-- The anon role has no direct table grants and cannot enumerate another tenant's media.
