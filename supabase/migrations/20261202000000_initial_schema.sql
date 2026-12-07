-- Safari travel content and inquiry schema for Supabase.
-- Live flight and hotel search results are deliberately not persisted here.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

create or replace function public.create_member_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', new.raw_user_meta_data ->> 'full_name'))
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.protect_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an administrator can change profile roles';
  end if;
  return new;
end;
$$;

create table public.services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  details text not null default '',
  highlights text[] not null default '{}',
  icon text not null default '',
  image_url text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.destinations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  country text not null default '',
  subtitle text not null default '',
  description text not null default '',
  hero_image_url text not null default '',
  highlights text[] not null default '{}',
  is_published boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.airlines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  iata_code text unique check (iata_code is null or iata_code ~ '^[A-Z0-9]{2}$'),
  logo_url text not null default '',
  website_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.travel_packages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  package_type text not null check (package_type in ('hajj', 'umrah', 'domestic_trip', 'international_trip')),
  title text not null,
  summary text not null default '',
  description text not null default '',
  price_from numeric(12,2) check (price_from is null or price_from >= 0),
  currency text not null default 'EGP' check (currency in ('EGP', 'SAR', 'AED', 'USD', 'EUR')),
  duration_days smallint check (duration_days is null or duration_days > 0),
  duration_nights smallint check (duration_nights is null or duration_nights >= 0),
  airline_id uuid references public.airlines(id) on delete set null,
  included_items text[] not null default '{}',
  excluded_items text[] not null default '{}',
  is_published boolean not null default false,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.package_departures (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.travel_packages(id) on delete cascade,
  departure_date date,
  return_date date,
  price numeric(12,2) check (price is null or price >= 0),
  currency text not null default 'EGP' check (currency in ('EGP', 'SAR', 'AED', 'USD', 'EUR')),
  seats_available integer check (seats_available is null or seats_available >= 0),
  is_open boolean not null default true,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (return_date is null or departure_date is null or return_date >= departure_date)
);

create table public.package_itinerary_days (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.travel_packages(id) on delete cascade,
  day_number smallint not null check (day_number > 0),
  title text not null,
  description text not null default '',
  unique (package_id, day_number)
);

create table public.package_images (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.travel_packages(id) on delete cascade,
  image_url text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.package_destinations (
  package_id uuid not null references public.travel_packages(id) on delete cascade,
  destination_id uuid not null references public.destinations(id) on delete cascade,
  primary key (package_id, destination_id)
);

-- Curated hotel directory only; dated availability and prices come from StayingAPI.
create table public.hotels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  destination_id uuid references public.destinations(id) on delete set null,
  address text not null default '',
  star_rating numeric(2,1) check (star_rating is null or star_rating between 0 and 5),
  amenities text[] not null default '{}',
  image_url text not null default '',
  website_url text not null default '',
  is_published boolean not null default false,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.hotel_images (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  image_url text not null,
  alt_text text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Manually curated promotional flights; live search prices stay transient.
create table public.flight_offers (
  id uuid primary key default gen_random_uuid(),
  origin_code text not null check (origin_code ~ '^[A-Z]{3}$'),
  destination_code text not null check (destination_code ~ '^[A-Z]{3}$'),
  airline_id uuid references public.airlines(id) on delete set null,
  departure_date date,
  return_date date,
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'EGP' check (currency in ('EGP', 'SAR', 'AED', 'USD', 'EUR')),
  offer_url text not null default '',
  valid_until timestamptz,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (origin_code <> destination_code),
  check (return_date is null or departure_date is null or return_date >= departure_date)
);

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  phone text not null check (char_length(trim(phone)) between 7 and 30),
  email text check (email is null or char_length(email) <= 254),
  service_slug text,
  package_id uuid references public.travel_packages(id) on delete set null,
  destination_id uuid references public.destinations(id) on delete set null,
  travel_date date,
  traveler_count smallint check (traveler_count is null or traveler_count between 1 and 50),
  message text not null default '' check (char_length(message) <= 5000),
  status text not null default 'new' check (status in ('new', 'in_progress', 'replied', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  quote text not null,
  rating smallint check (rating is null or rating between 1 and 5),
  is_approved boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index travel_packages_public_list_idx on public.travel_packages (package_type, is_published, sort_order);
create index package_departures_package_date_idx on public.package_departures (package_id, departure_date);
create index package_images_order_idx on public.package_images (package_id, sort_order);
create index hotels_public_list_idx on public.hotels (is_published, is_featured, sort_order);
create index hotels_destination_idx on public.hotels (destination_id);
create index hotel_images_order_idx on public.hotel_images (hotel_id, sort_order);
create index flight_offers_public_list_idx on public.flight_offers (is_published, departure_date);
create index inquiries_status_created_idx on public.inquiries (status, created_at desc);
create index testimonials_approved_list_idx on public.testimonials (is_approved, sort_order);

create trigger auth_user_profile_created
  after insert on auth.users
  for each row execute procedure public.create_member_profile();
create trigger profile_role_protected
  before update on public.profiles
  for each row execute procedure public.protect_profile_role();

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles', 'services', 'destinations', 'airlines', 'travel_packages',
    'package_departures', 'hotels', 'flight_offers', 'inquiries',
    'testimonials', 'site_settings'
  ] loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute procedure public.set_updated_at()', table_name);
  end loop;

  foreach table_name in array array[
    'profiles', 'services', 'destinations', 'airlines', 'travel_packages',
    'package_departures', 'package_itinerary_days', 'package_images',
    'package_destinations', 'hotels', 'hotel_images', 'flight_offers',
    'inquiries', 'testimonials', 'site_settings'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
  end loop;
end;
$$;

create policy "members read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()) or (select public.is_admin()));
create policy "members update own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid()) or (select public.is_admin()))
  with check (id = (select auth.uid()) or (select public.is_admin()));
create policy "admins manage profiles" on public.profiles
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read active services" on public.services
  for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "admins manage services" on public.services
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published destinations" on public.destinations
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admins manage destinations" on public.destinations
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read airlines" on public.airlines
  for select to anon, authenticated using (true);
create policy "admins manage airlines" on public.airlines
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published packages" on public.travel_packages
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admins manage packages" on public.travel_packages
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published departures" on public.package_departures
  for select to anon, authenticated using (
    is_open and exists (
      select 1 from public.travel_packages p
      where p.id = package_id and p.is_published
    ) or (select public.is_admin())
  );
create policy "admins manage departures" on public.package_departures
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published itineraries" on public.package_itinerary_days
  for select to anon, authenticated using (
    exists (select 1 from public.travel_packages p where p.id = package_id and p.is_published)
    or (select public.is_admin())
  );
create policy "admins manage itineraries" on public.package_itinerary_days
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published package images" on public.package_images
  for select to anon, authenticated using (
    exists (select 1 from public.travel_packages p where p.id = package_id and p.is_published)
    or (select public.is_admin())
  );
create policy "admins manage package images" on public.package_images
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read package destination links" on public.package_destinations
  for select to anon, authenticated using (
    exists (select 1 from public.travel_packages p where p.id = package_id and p.is_published)
    or (select public.is_admin())
  );
create policy "admins manage package destination links" on public.package_destinations
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published hotels" on public.hotels
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admins manage hotels" on public.hotels
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read published hotel images" on public.hotel_images
  for select to anon, authenticated using (
    exists (select 1 from public.hotels h where h.id = hotel_id and h.is_published)
    or (select public.is_admin())
  );
create policy "admins manage hotel images" on public.hotel_images
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read current flight offers" on public.flight_offers
  for select to anon, authenticated using (
    is_published and (valid_until is null or valid_until >= now())
    or (select public.is_admin())
  );
create policy "admins manage flight offers" on public.flight_offers
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "visitors submit new inquiries" on public.inquiries
  for insert to anon, authenticated with check (status = 'new');
create policy "admins manage inquiries" on public.inquiries
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read approved testimonials" on public.testimonials
  for select to anon, authenticated using (is_approved or (select public.is_admin()));
create policy "admins manage testimonials" on public.testimonials
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public read public site settings" on public.site_settings
  for select to anon, authenticated using (key in ('contact', 'social', 'branding') or (select public.is_admin()));
create policy "admins manage site settings" on public.site_settings
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
