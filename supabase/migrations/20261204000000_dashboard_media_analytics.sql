-- Dashboard support for tenant-scoped media uploads and privacy-preserving visit counts.
-- Apply after 20261203000000_multi_tenant_saas.sql.

alter table public.inquiries
  add column if not exists requested_destination text not null default ''
  check (char_length(requested_destination) <= 180);

create table if not exists public.tenant_daily_visitors (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  visit_date date not null,
  visitor_hash text not null check (visitor_hash ~ '^[a-f0-9]{64}$'),
  first_path text not null check (char_length(first_path) between 1 and 300),
  created_at timestamptz not null default now(),
  primary key (tenant_id, visit_date, visitor_hash)
);

create index if not exists tenant_daily_visitors_date_idx
  on public.tenant_daily_visitors(tenant_id, visit_date desc);

revoke all on public.tenant_daily_visitors from anon, authenticated;
grant select on public.tenant_daily_visitors to authenticated;
grant select, insert, update, delete on public.tenant_daily_visitors to service_role;
alter table public.tenant_daily_visitors enable row level security;

drop policy if exists tenant_daily_visitors_member_read on public.tenant_daily_visitors;
create policy tenant_daily_visitors_member_read on public.tenant_daily_visitors
  for select to authenticated
  using (private.has_tenant_role(tenant_id, array['owner','admin','editor','staff']));

-- Public bucket: files are readable by URL; writes are limited to a member's tenant folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tenant-media',
  'tenant-media',
  true,
  10485760,
  array['image/jpeg','image/png','image/webp','image/avif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists tenant_media_insert on storage.objects;
drop policy if exists tenant_media_update on storage.objects;
drop policy if exists tenant_media_delete on storage.objects;

create policy tenant_media_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'tenant-media'
    and private.has_tenant_role(
      case
        when coalesce((storage.foldername(name))[1], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end,
      array['owner','admin','editor']
    )
  );

create policy tenant_media_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'tenant-media'
    and private.has_tenant_role(
      case
        when coalesce((storage.foldername(name))[1], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end,
      array['owner','admin','editor']
    )
  )
  with check (
    bucket_id = 'tenant-media'
    and private.has_tenant_role(
      case
        when coalesce((storage.foldername(name))[1], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end,
      array['owner','admin','editor']
    )
  );

create policy tenant_media_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'tenant-media'
    and private.has_tenant_role(
      case
        when coalesce((storage.foldername(name))[1], '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
        then ((storage.foldername(name))[1])::uuid
        else null
      end,
      array['owner','admin','editor']
    )
  );
