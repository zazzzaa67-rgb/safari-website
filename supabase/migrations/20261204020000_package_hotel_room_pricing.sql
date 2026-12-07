-- Company-scoped hotel names and per-person prices by room occupancy.
alter table public.travel_packages
  add column if not exists makkah_hotel_name varchar(180) not null default '',
  add column if not exists madinah_hotel_name varchar(180) not null default '';

create table if not exists public.package_room_prices (
  tenant_id uuid not null,
  package_id uuid not null,
  occupancy_type text not null check (occupancy_type in ('double', 'triple', 'quadruple')),
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'EGP' check (currency in ('EGP', 'SAR', 'AED', 'USD', 'EUR')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, package_id, occupancy_type),
  constraint package_room_prices_package_tenant_fk
    foreign key (tenant_id, package_id)
    references public.travel_packages (tenant_id, id)
    on delete cascade
);

create index if not exists package_room_prices_tenant_package_idx
  on public.package_room_prices (tenant_id, package_id);

revoke all on table public.package_room_prices from public, anon, authenticated, service_role;
grant select on table public.package_room_prices to anon, authenticated, service_role;
grant insert, update, delete on table public.package_room_prices to authenticated;

alter table public.package_room_prices enable row level security;

drop policy if exists package_room_prices_read_scoped on public.package_room_prices;
create policy package_room_prices_read_scoped
  on public.package_room_prices for select to anon, authenticated
  using (
    (private.is_public_tenant(tenant_id) and exists (
      select 1 from public.travel_packages p
      where p.tenant_id = package_room_prices.tenant_id
        and p.id = package_room_prices.package_id
        and p.is_published
    ))
    or private.has_tenant_role(tenant_id, array['owner', 'admin', 'editor', 'staff'])
  );

drop policy if exists package_room_prices_write_scoped on public.package_room_prices;
create policy package_room_prices_write_scoped
  on public.package_room_prices for all to authenticated
  using (private.has_tenant_role(tenant_id, array['owner', 'admin', 'editor']))
  with check (private.has_tenant_role(tenant_id, array['owner', 'admin', 'editor']));

drop trigger if exists package_room_prices_updated_at on public.package_room_prices;
create trigger package_room_prices_updated_at
  before update on public.package_room_prices
  for each row execute function public.set_updated_at();
