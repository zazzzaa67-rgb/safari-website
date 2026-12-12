create table public.package_sections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  package_type text not null check (package_type in ('hajj','umrah','domestic_trip','visa')),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (tenant_id,id),
  unique (tenant_id,package_type,name),
  unique (tenant_id,id,package_type)
);
alter table public.travel_packages add column section_id uuid;
alter table public.travel_packages add constraint travel_packages_section_tenant_fk
  foreign key (tenant_id,section_id) references public.package_sections(tenant_id,id) on delete set null (section_id);
create index package_sections_tenant_type_idx on public.package_sections(tenant_id,package_type,sort_order);
grant select on public.package_sections to anon,authenticated;
grant insert,update,delete on public.package_sections to authenticated;
alter table public.package_sections enable row level security;
create policy package_sections_read_scoped on public.package_sections for select to anon,authenticated
  using ((private.is_public_tenant(tenant_id)) or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy package_sections_write_scoped on public.package_sections for all to authenticated
  using (private.has_tenant_role(tenant_id,array['owner','admin','editor']))
  with check (private.has_tenant_role(tenant_id,array['owner','admin','editor']));
