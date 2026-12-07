-- Multi-tenant foundation. Keep the original migration immutable.
-- Fresh projects apply the legacy schema then this migration in timestamp order.
-- Existing projects apply this migration only after migration history is reconciled.
set search_path = pg_catalog, public;

do $preflight$
declare v_table text;
begin
  foreach v_table in array array[
    'profiles','services','destinations','airlines','travel_packages','package_departures',
    'package_itinerary_days','package_images','package_destinations','hotels','hotel_images',
    'flight_offers','inquiries','testimonials','site_settings'
  ] loop
    if to_regclass(format('public.%I', v_table)) is null then
      raise exception 'Required legacy table public.% is missing. Apply the original schema migration first.', v_table using errcode='42P01';
    end if;
    if exists (select 1 from information_schema.columns
      where table_schema='public' and table_name=v_table and column_name='tenant_id') then
      raise exception 'public.% already has tenant_id; reconcile partial/manual changes before retrying.', v_table using errcode='55000';
    end if;
  end loop;
end $preflight$;

create schema if not exists private;
alter schema private owner to postgres;
revoke all on schema private from public, anon, authenticated, service_role;
grant usage on schema private to anon, authenticated;

-- Use a private persistent snapshot because the Supabase SQL Editor may run
-- statements on separate sessions; a TEMP table is not reliable there.
create table private._multi_tenant_legacy_counts (
  table_name text primary key,
  row_count bigint not null
);
alter table private._multi_tenant_legacy_counts enable row level security;
do $count_before$
declare v_table text;
begin
  foreach v_table in array array[
    'profiles','services','destinations','airlines','travel_packages','package_departures',
    'package_itinerary_days','package_images','package_destinations','hotels','hotel_images',
    'flight_offers','inquiries','testimonials','site_settings'
  ] loop
    execute format('insert into private._multi_tenant_legacy_counts select %L,count(*) from public.%I',v_table,v_table);
  end loop;
end $count_before$;

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.tenant_memberships (
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner','admin','editor','staff')),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id,user_id)
);
create table public.tenant_settings (
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  key text not null check (char_length(btrim(key)) between 1 and 120),
  value jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (tenant_id,key)
);
create table public.tenant_domains (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  domain text not null unique check (char_length(domain) between 3 and 253)
    check (domain=lower(btrim(domain)) and domain !~ '[/[:space:]:]'),
  verification_status text not null default 'pending'
    check (verification_status in ('pending','verified','rejected')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  check ((verification_status='verified') = (verified_at is not null))
);
create index tenant_memberships_user_idx on public.tenant_memberships(user_id,status,tenant_id);
create index tenant_domains_verified_idx on public.tenant_domains(domain) where verification_status='verified';

insert into public.tenants(name,slug) values ('Safari Travel','safari-travel');

alter table public.services add column tenant_id uuid;
alter table public.destinations add column tenant_id uuid;
alter table public.travel_packages add column tenant_id uuid;
alter table public.package_departures add column tenant_id uuid;
alter table public.package_itinerary_days add column tenant_id uuid;
alter table public.package_images add column tenant_id uuid;
alter table public.package_destinations add column tenant_id uuid;
alter table public.hotels add column tenant_id uuid;
alter table public.hotel_images add column tenant_id uuid;
alter table public.flight_offers add column tenant_id uuid;
alter table public.inquiries add column tenant_id uuid;
alter table public.inquiries add column service_id uuid;
alter table public.testimonials add column tenant_id uuid;
alter table public.site_settings add column tenant_id uuid;

-- The preflight establishes the original single-company schema: map its rows
-- to Safari. Partial tenant migrations are rejected above, never guessed.
do $backfill$
declare v_table text; v_count bigint; v_safari_id uuid;
begin
  select id into strict v_safari_id from public.tenants where slug='safari-travel' for update;
  foreach v_table in array array[
    'services','destinations','travel_packages','package_departures','package_itinerary_days',
    'package_images','package_destinations','hotels','hotel_images','flight_offers',
    'inquiries','testimonials','site_settings'
  ] loop
    execute format('update public.%I set tenant_id=$1 where tenant_id is null',v_table) using v_safari_id;
    execute format('select count(*) from public.%I where tenant_id is null',v_table) into v_count;
    if v_count <> 0 then
      raise exception 'Rows without tenant found in public.%; migration stopped.',v_table using errcode='23502';
    end if;
  end loop;
end $backfill$;

-- Keep the legacy slug as an inquiry snapshot, and add a nullable scoped
-- relation where the referenced service still exists.
update public.inquiries i
set service_id=s.id
from public.services s
where s.tenant_id=i.tenant_id and s.slug=i.service_slug;

alter table public.services alter column tenant_id set not null;
alter table public.destinations alter column tenant_id set not null;
alter table public.travel_packages alter column tenant_id set not null;
alter table public.package_departures alter column tenant_id set not null;
alter table public.package_itinerary_days alter column tenant_id set not null;
alter table public.package_images alter column tenant_id set not null;
alter table public.package_destinations alter column tenant_id set not null;
alter table public.hotels alter column tenant_id set not null;
alter table public.hotel_images alter column tenant_id set not null;
alter table public.flight_offers alter column tenant_id set not null;
alter table public.inquiries alter column tenant_id set not null;
alter table public.testimonials alter column tenant_id set not null;
alter table public.site_settings alter column tenant_id set not null;

alter table public.services drop constraint services_slug_key;
alter table public.destinations drop constraint destinations_slug_key;
alter table public.travel_packages drop constraint travel_packages_slug_key;
alter table public.hotels drop constraint hotels_slug_key;
alter table public.services add constraint services_tenant_slug_key unique(tenant_id,slug);
alter table public.destinations add constraint destinations_tenant_slug_key unique(tenant_id,slug);
alter table public.travel_packages add constraint travel_packages_tenant_slug_key unique(tenant_id,slug);
alter table public.hotels add constraint hotels_tenant_slug_key unique(tenant_id,slug);
alter table public.services add constraint services_tenant_id_id_key unique(tenant_id,id);
alter table public.destinations add constraint destinations_tenant_id_id_key unique(tenant_id,id);
alter table public.travel_packages add constraint travel_packages_tenant_id_id_key unique(tenant_id,id);
alter table public.hotels add constraint hotels_tenant_id_id_key unique(tenant_id,id);

alter table public.package_itinerary_days drop constraint package_itinerary_days_package_id_day_number_key;
alter table public.package_itinerary_days add constraint itinerary_tenant_package_day_key unique(tenant_id,package_id,day_number);
alter table public.package_destinations drop constraint package_destinations_pkey;
alter table public.package_destinations add constraint package_destinations_pkey primary key(tenant_id,package_id,destination_id);
alter table public.site_settings drop constraint site_settings_pkey;
alter table public.site_settings add constraint site_settings_pkey primary key(tenant_id,key);

alter table public.package_departures drop constraint package_departures_package_id_fkey;
alter table public.package_itinerary_days drop constraint package_itinerary_days_package_id_fkey;
alter table public.package_images drop constraint package_images_package_id_fkey;
alter table public.package_destinations drop constraint package_destinations_package_id_fkey;
alter table public.package_destinations drop constraint package_destinations_destination_id_fkey;
alter table public.hotels drop constraint hotels_destination_id_fkey;
alter table public.hotel_images drop constraint hotel_images_hotel_id_fkey;
alter table public.inquiries drop constraint inquiries_package_id_fkey;
alter table public.inquiries drop constraint inquiries_destination_id_fkey;

do $tenant_fks$
declare t text;
begin
 foreach t in array array['services','destinations','travel_packages','package_departures',
  'package_itinerary_days','package_images','package_destinations','hotels','hotel_images',
  'flight_offers','inquiries','testimonials','site_settings'] loop
   execute format('alter table public.%I add constraint %I foreign key(tenant_id) references public.tenants(id) on delete restrict',t,t||'_tenant_fk');
 end loop;
end $tenant_fks$;

alter table public.package_departures add constraint departures_package_tenant_fk
 foreign key(tenant_id,package_id) references public.travel_packages(tenant_id,id) on delete cascade;
alter table public.package_itinerary_days add constraint itinerary_package_tenant_fk
 foreign key(tenant_id,package_id) references public.travel_packages(tenant_id,id) on delete cascade;
alter table public.package_images add constraint package_images_package_tenant_fk
 foreign key(tenant_id,package_id) references public.travel_packages(tenant_id,id) on delete cascade;
alter table public.package_destinations add constraint package_dest_package_tenant_fk
 foreign key(tenant_id,package_id) references public.travel_packages(tenant_id,id) on delete cascade;
alter table public.package_destinations add constraint package_dest_destination_tenant_fk
 foreign key(tenant_id,destination_id) references public.destinations(tenant_id,id) on delete cascade;
alter table public.hotels add constraint hotels_destination_tenant_fk
 foreign key(tenant_id,destination_id) references public.destinations(tenant_id,id) on delete restrict;
alter table public.hotel_images add constraint hotel_images_hotel_tenant_fk
 foreign key(tenant_id,hotel_id) references public.hotels(tenant_id,id) on delete cascade;
alter table public.inquiries add constraint inquiries_package_tenant_fk
 foreign key(tenant_id,package_id) references public.travel_packages(tenant_id,id) on delete restrict;
alter table public.inquiries add constraint inquiries_destination_tenant_fk
 foreign key(tenant_id,destination_id) references public.destinations(tenant_id,id) on delete restrict;
alter table public.inquiries add constraint inquiries_service_tenant_fk
 foreign key(tenant_id,service_id) references public.services(tenant_id,id) on delete restrict;

create index services_tenant_active_idx on public.services(tenant_id,is_active,sort_order);
create index destinations_tenant_published_idx on public.destinations(tenant_id,is_published,sort_order);
create index packages_tenant_published_idx on public.travel_packages(tenant_id,is_published,sort_order);
create index departures_tenant_package_date_idx on public.package_departures(tenant_id,package_id,departure_date);
create index package_images_tenant_order_idx on public.package_images(tenant_id,package_id,sort_order);
create index hotels_tenant_published_idx on public.hotels(tenant_id,is_published,sort_order);
create index hotel_images_tenant_order_idx on public.hotel_images(tenant_id,hotel_id,sort_order);
create index flight_offers_tenant_public_idx on public.flight_offers(tenant_id,is_published,departure_date);
create index inquiries_tenant_status_created_idx on public.inquiries(tenant_id,status,created_at desc);
create index inquiries_tenant_service_idx on public.inquiries(tenant_id,service_id) where service_id is not null;

-- Legacy admins retain administrative access to Safari, but no one is made owner.
insert into public.tenant_memberships(tenant_id,user_id,role)
select t.id,p.id,'admin' from public.tenants t cross join public.profiles p
where t.slug='safari-travel' and p.role='admin';

drop policy if exists "members read own profile" on public.profiles;
drop policy if exists "members update own profile" on public.profiles;
drop policy if exists "admins manage profiles" on public.profiles;
drop trigger if exists profile_role_protected on public.profiles;
drop function if exists public.protect_profile_role();

-- Remove all old policies on affected relations to prevent permissive OR leaks.
do $drop_policies$
declare p record;
begin
 for p in select schemaname,tablename,policyname from pg_policies where schemaname='public'
  and tablename=any(array['profiles','services','destinations','airlines','travel_packages',
   'package_departures','package_itinerary_days','package_images','package_destinations',
   'hotels','hotel_images','flight_offers','inquiries','testimonials','site_settings'])
 loop
  execute format('drop policy %I on %I.%I',p.policyname,p.schemaname,p.tablename);
 end loop;
end $drop_policies$;

revoke all on function public.is_admin() from public,anon,authenticated,service_role;
drop function public.is_admin();
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles drop column role;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path=''
as $$ begin new.updated_at:=pg_catalog.now(); return new; end $$;
create or replace function public.create_member_profile()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 insert into public.profiles(id,display_name)
 values(new.id,coalesce(new.raw_user_meta_data->>'name',new.raw_user_meta_data->>'full_name'))
 on conflict(id) do nothing;
 return new;
end $$;
revoke all on function public.set_updated_at() from public,anon,authenticated,service_role;
revoke all on function public.create_member_profile() from public,anon,authenticated,service_role;

create or replace function private.has_tenant_role(p_tenant_id uuid,p_roles text[])
returns boolean language sql stable security definer set search_path=''
as $$
 select auth.uid() is not null and exists(
  select 1 from public.tenant_memberships m join public.tenants t on t.id=m.tenant_id
  where m.tenant_id=p_tenant_id and m.user_id=(select auth.uid()) and m.status='active'
   and m.role=any(p_roles) and t.is_active
 );
$$;
create or replace function private.is_public_tenant(p_tenant_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists(
  select 1 from public.tenants t join public.tenant_domains d on d.tenant_id=t.id
  where t.id=p_tenant_id and t.is_active and d.verification_status='verified'
   and d.domain=lower(regexp_replace(regexp_replace(
     coalesce((nullif(current_setting('request.headers',true),'')::jsonb->>'host'), ''),
     ':[0-9]+$',''),'\.$',''))
 );
$$;
revoke all on function private.has_tenant_role(uuid,text[]) from public,anon,authenticated,service_role;
revoke all on function private.is_public_tenant(uuid) from public,anon,authenticated,service_role;
grant execute on function private.has_tenant_role(uuid,text[]) to anon,authenticated;
grant execute on function private.is_public_tenant(uuid) to anon,authenticated;

create or replace function private.guard_last_tenant_owner()
returns trigger language plpgsql security definer set search_path=''
as $$
declare v_other_owner boolean; v_removing_owner boolean:=false;
begin
 perform 1 from public.tenants where id=old.tenant_id for update;
 if tg_op='UPDATE' and old.role='owner'
   and (new.tenant_id is distinct from old.tenant_id or new.user_id is distinct from old.user_id) then
  raise exception 'Owner identity cannot be changed; use ownership transfer' using errcode='42501';
 end if;
 if old.role='owner' and old.status='active' then
  if tg_op='DELETE' then
   v_removing_owner:=true;
  else
   v_removing_owner:=new.role is distinct from 'owner' or new.status is distinct from 'active';
  end if;
 end if;
 if v_removing_owner then
  select exists(select 1 from public.tenant_memberships m where m.tenant_id=old.tenant_id
    and m.user_id<>old.user_id and m.role='owner' and m.status='active') into v_other_owner;
  if not v_other_owner then
   raise exception 'A tenant must retain at least one active owner' using errcode='23514';
  end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
revoke all on function private.guard_last_tenant_owner() from public,anon,authenticated,service_role;
create trigger tenant_membership_owner_guard before update or delete on public.tenant_memberships
for each row execute function private.guard_last_tenant_owner();

create or replace function public.manage_tenant_member(
 p_tenant_id uuid,p_user_id uuid,p_role text,p_status text default 'active')
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid(); v_actor_role text; v_target_role text;
begin
 if v_actor is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_tenant_id is null or p_user_id is null or p_role is null or p_status is null then
  raise exception 'Tenant, user, role, and status are required' using errcode='22004'; end if;
 if p_role not in ('admin','editor','staff') or p_status not in ('active','inactive') then
  raise exception 'Invalid role or status' using errcode='22023'; end if;
 perform 1 from public.tenants where id=p_tenant_id and is_active for update;
 if not found then raise exception 'Tenant not found or inactive' using errcode='42501'; end if;
 select role into v_actor_role from public.tenant_memberships
  where tenant_id=p_tenant_id and user_id=v_actor and status='active';
 if v_actor_role is null or v_actor_role not in ('owner','admin') then
  raise exception 'Active owner or admin membership required' using errcode='42501'; end if;
 select role into v_target_role from public.tenant_memberships
  where tenant_id=p_tenant_id and user_id=p_user_id for update;
 if v_target_role='owner' then
  raise exception 'Owner changes require ownership transfer' using errcode='42501'; end if;
 if v_actor_role='admin' and (p_role not in ('editor','staff') or v_target_role='admin') then
  raise exception 'Admins may manage editors and staff only' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles where id=p_user_id) then
  raise exception 'Target profile does not exist' using errcode='23503'; end if;
 insert into public.tenant_memberships(tenant_id,user_id,role,status)
 values(p_tenant_id,p_user_id,p_role,p_status)
 on conflict(tenant_id,user_id) do update
 set role=excluded.role,status=excluded.status,updated_at=pg_catalog.now();
end $$;

create or replace function public.transfer_tenant_ownership(p_tenant_id uuid,p_new_owner_user_id uuid)
returns void language plpgsql security definer set search_path=''
as $$
declare v_actor uuid:=auth.uid();
begin
 if v_actor is null or p_tenant_id is null or p_new_owner_user_id is null then
  raise exception 'Authentication, tenant, and target owner are required' using errcode='42501'; end if;
 perform 1 from public.tenants where id=p_tenant_id and is_active for update;
 if not found then raise exception 'Tenant not found or inactive' using errcode='42501'; end if;
 if not exists(select 1 from public.tenant_memberships where tenant_id=p_tenant_id
   and user_id=v_actor and role='owner' and status='active') then
  raise exception 'Only the active owner may transfer ownership' using errcode='42501'; end if;
 if p_new_owner_user_id=v_actor then
  raise exception 'New owner must be another active member' using errcode='22023'; end if;
 perform 1 from public.tenant_memberships where tenant_id=p_tenant_id
  and user_id=p_new_owner_user_id and status='active' for update;
 if not found then raise exception 'Target must be an active member' using errcode='23503'; end if;
 update public.tenant_memberships set role='owner',updated_at=pg_catalog.now()
  where tenant_id=p_tenant_id and user_id=p_new_owner_user_id;
 update public.tenant_memberships set role='admin',updated_at=pg_catalog.now()
  where tenant_id=p_tenant_id and user_id=v_actor;
end $$;

create or replace function public.bootstrap_safari_owner(p_verified_email text)
returns uuid language plpgsql security definer set search_path=''
as $$
declare v_tenant_id uuid; v_user_id uuid; v_name text;
begin
 if auth.role() is distinct from 'service_role' then
  raise exception 'Bootstrap is restricted to a trusted server service role' using errcode='42501'; end if;
 if p_verified_email is null or btrim(p_verified_email)='' then
  raise exception 'Confirmed user email is required' using errcode='22004'; end if;
 select id into v_tenant_id from public.tenants where slug='safari-travel' and is_active for update;
 if not found then raise exception 'Safari Travel tenant unavailable' using errcode='55000'; end if;
 if exists(select 1 from public.tenant_memberships where tenant_id=v_tenant_id and role='owner') then
  raise exception 'Safari Travel already has an owner' using errcode='23505'; end if;
 select u.id,coalesce(u.raw_user_meta_data->>'name',u.raw_user_meta_data->>'full_name')
  into v_user_id,v_name from auth.users u
  where lower(u.email)=lower(btrim(p_verified_email)) and u.email_confirmed_at is not null;
 if v_user_id is null then raise exception 'No confirmed auth user matches this email' using errcode='23503'; end if;
 insert into public.profiles(id,display_name) values(v_user_id,v_name) on conflict(id) do nothing;
 insert into public.tenant_memberships(tenant_id,user_id,role,status)
  values(v_tenant_id,v_user_id,'owner','active');
 return v_tenant_id;
end $$;

revoke all on function public.manage_tenant_member(uuid,uuid,text,text) from public,anon,authenticated,service_role;
revoke all on function public.transfer_tenant_ownership(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.bootstrap_safari_owner(text) from public,anon,authenticated,service_role;
grant execute on function public.manage_tenant_member(uuid,uuid,text,text) to authenticated;
grant execute on function public.transfer_tenant_ownership(uuid,uuid) to authenticated;
grant execute on function public.bootstrap_safari_owner(text) to service_role;

create or replace function private.touch_tenant()
returns trigger language plpgsql set search_path=''
as $$ begin new.updated_at:=pg_catalog.now(); return new; end $$;
revoke all on function private.touch_tenant() from public,anon,authenticated,service_role;
create trigger tenants_updated_at before update on public.tenants for each row execute function private.touch_tenant();
create trigger memberships_updated_at before update on public.tenant_memberships for each row execute function private.touch_tenant();
create trigger tenant_settings_updated_at before update on public.tenant_settings for each row execute function private.touch_tenant();

create or replace function private.guard_tenant_id_immutable()
returns trigger language plpgsql set search_path=''
as $$
begin
 if new.tenant_id is distinct from old.tenant_id then
  raise exception 'tenant_id cannot be changed after row creation' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.guard_tenant_id_immutable() from public,anon,authenticated,service_role;
do $tenant_immutability$
declare v_table text;
begin
 foreach v_table in array array['services','destinations','travel_packages','package_departures',
  'package_itinerary_days','package_images','package_destinations','hotels','hotel_images',
  'flight_offers','inquiries','testimonials','site_settings'] loop
  execute format('create trigger %I before update of tenant_id on public.%I for each row execute function private.guard_tenant_id_immutable()',
    v_table||'_tenant_immutable',v_table);
 end loop;
end $tenant_immutability$;

revoke all on public.profiles,public.tenants,public.tenant_memberships,public.tenant_settings,public.tenant_domains,
 public.services,public.destinations,public.travel_packages,public.package_departures,
 public.package_itinerary_days,public.package_images,public.package_destinations,public.hotels,
 public.hotel_images,public.flight_offers,public.inquiries,public.testimonials,public.site_settings,
 public.airlines from anon,authenticated;
grant select,update on public.profiles to authenticated;
grant select on public.tenants to anon,authenticated;
grant update(name) on public.tenants to authenticated;
grant select on public.tenant_memberships to authenticated;
grant select,insert,update,delete on public.tenant_settings,public.tenant_domains to authenticated;
grant select on public.services,public.destinations,public.travel_packages,public.package_departures,
 public.package_itinerary_days,public.package_images,public.package_destinations,public.hotels,
 public.hotel_images,public.flight_offers,public.testimonials,public.site_settings to anon,authenticated;
grant insert,update,delete on public.services,public.destinations,public.travel_packages,
 public.package_departures,public.package_itinerary_days,public.package_images,public.package_destinations,
 public.hotels,public.hotel_images,public.flight_offers,public.testimonials,public.site_settings to authenticated;
grant select on public.airlines to anon,authenticated;
grant select,update on public.inquiries to authenticated;

alter table public.profiles enable row level security;
alter table public.tenants enable row level security;
alter table public.tenant_memberships enable row level security;
alter table public.tenant_settings enable row level security;
alter table public.tenant_domains enable row level security;
alter table public.services enable row level security;
alter table public.destinations enable row level security;
alter table public.airlines enable row level security;
alter table public.travel_packages enable row level security;
alter table public.package_departures enable row level security;
alter table public.package_itinerary_days enable row level security;
alter table public.package_images enable row level security;
alter table public.package_destinations enable row level security;
alter table public.hotels enable row level security;
alter table public.hotel_images enable row level security;
alter table public.flight_offers enable row level security;
alter table public.inquiries enable row level security;
alter table public.testimonials enable row level security;
alter table public.site_settings enable row level security;

create policy profiles_self_read on public.profiles for select to authenticated using(id=(select auth.uid()));
create policy profiles_company_admin_read on public.profiles for select to authenticated
 using(exists(select 1 from public.tenant_memberships m
   where m.user_id=profiles.id and private.has_tenant_role(m.tenant_id,array['owner','admin'])));
create policy profiles_self_update on public.profiles for update to authenticated
 using(id=(select auth.uid())) with check(id=(select auth.uid()));
create policy tenants_select_scoped on public.tenants for select to anon,authenticated
 using(private.is_public_tenant(id) or private.has_tenant_role(id,array['owner','admin','editor','staff']));
create policy tenants_update_managers on public.tenants for update to authenticated
 using(private.has_tenant_role(id,array['owner','admin']))
 with check(private.has_tenant_role(id,array['owner','admin']));
create policy memberships_select_scoped on public.tenant_memberships for select to authenticated
 using(user_id=(select auth.uid()) or private.has_tenant_role(tenant_id,array['owner','admin']));
create policy tenant_settings_select_scoped on public.tenant_settings for select to anon,authenticated
 using((is_public and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy tenant_settings_manage on public.tenant_settings for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin']));
create policy tenant_domains_select_scoped on public.tenant_domains for select to anon,authenticated
 using((verification_status='verified' and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy tenant_domains_insert_pending on public.tenant_domains for insert to authenticated
 with check(verification_status='pending' and verified_at is null
  and private.has_tenant_role(tenant_id,array['owner','admin']));
create policy tenant_domains_update_pending on public.tenant_domains for update to authenticated
 using(verification_status='pending' and verified_at is null
  and private.has_tenant_role(tenant_id,array['owner','admin']))
 with check(verification_status='pending' and verified_at is null
  and private.has_tenant_role(tenant_id,array['owner','admin']));
create policy tenant_domains_delete_pending on public.tenant_domains for delete to authenticated
 using(verification_status='pending' and verified_at is null
  and private.has_tenant_role(tenant_id,array['owner','admin']));
create policy airlines_public_read on public.airlines for select to anon,authenticated using(true);

create policy services_read_scoped on public.services for select to anon,authenticated
 using((is_active and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy services_write_scoped on public.services for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy destinations_read_scoped on public.destinations for select to anon,authenticated
 using((is_published and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy destinations_write_scoped on public.destinations for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy packages_read_scoped on public.travel_packages for select to anon,authenticated
 using((is_published and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy packages_write_scoped on public.travel_packages for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));

create policy departures_read_scoped on public.package_departures for select to anon,authenticated
 using((is_open and private.is_public_tenant(tenant_id) and exists(select 1 from public.travel_packages p
   where p.tenant_id=package_departures.tenant_id and p.id=package_departures.package_id and p.is_published))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy departures_write_scoped on public.package_departures for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy itinerary_read_scoped on public.package_itinerary_days for select to anon,authenticated
 using((private.is_public_tenant(tenant_id) and exists(select 1 from public.travel_packages p
   where p.tenant_id=package_itinerary_days.tenant_id and p.id=package_itinerary_days.package_id and p.is_published))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy itinerary_write_scoped on public.package_itinerary_days for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy package_images_read_scoped on public.package_images for select to anon,authenticated
 using((private.is_public_tenant(tenant_id) and exists(select 1 from public.travel_packages p
   where p.tenant_id=package_images.tenant_id and p.id=package_images.package_id and p.is_published))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy package_images_write_scoped on public.package_images for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy package_destinations_read_scoped on public.package_destinations for select to anon,authenticated
 using((private.is_public_tenant(tenant_id) and exists(select 1 from public.travel_packages p
   where p.tenant_id=package_destinations.tenant_id and p.id=package_destinations.package_id and p.is_published))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy package_destinations_write_scoped on public.package_destinations for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));

create policy hotels_read_scoped on public.hotels for select to anon,authenticated
 using((is_published and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy hotels_write_scoped on public.hotels for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy hotel_images_read_scoped on public.hotel_images for select to anon,authenticated
 using((private.is_public_tenant(tenant_id) and exists(select 1 from public.hotels h
   where h.tenant_id=hotel_images.tenant_id and h.id=hotel_images.hotel_id and h.is_published))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy hotel_images_write_scoped on public.hotel_images for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy flight_offers_read_scoped on public.flight_offers for select to anon,authenticated
 using((is_published and (valid_until is null or valid_until>=now()) and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy flight_offers_write_scoped on public.flight_offers for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));

create policy inquiries_read_staff on public.inquiries for select to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','staff']));
create policy inquiries_update_staff on public.inquiries for update to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','staff']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','staff']));
create policy testimonials_read_scoped on public.testimonials for select to anon,authenticated
 using((is_approved and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy testimonials_write_scoped on public.testimonials for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin','editor']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin','editor']));
create policy site_settings_read_scoped on public.site_settings for select to anon,authenticated
 using((key in ('contact','social','branding') and private.is_public_tenant(tenant_id))
  or private.has_tenant_role(tenant_id,array['owner','admin','editor','staff']));
create policy site_settings_write_scoped on public.site_settings for all to authenticated
 using(private.has_tenant_role(tenant_id,array['owner','admin']))
 with check(private.has_tenant_role(tenant_id,array['owner','admin']));

comment on table public.tenant_settings is 'Per-tenant configuration; do not store secrets.';
comment on table public.tenant_domains is 'Domains remain pending until verified by a trusted server-side process.';
comment on function public.bootstrap_safari_owner(text) is 'Server-only one-time bootstrap using a confirmed auth email; never expose service_role credentials to browsers.';

do $count_after$
declare v_table text; v_expected bigint; v_actual bigint;
begin
  for v_table,v_expected in select table_name,row_count from private._multi_tenant_legacy_counts loop
    execute format('select count(*) from public.%I',v_table) into v_actual;
    if v_actual <> v_expected then
      raise exception 'Legacy row count changed for public.% (before %, after %); migration aborted.',v_table,v_expected,v_actual
        using errcode='55000';
    end if;
  end loop;
end $count_after$;
drop table private._multi_tenant_legacy_counts;

