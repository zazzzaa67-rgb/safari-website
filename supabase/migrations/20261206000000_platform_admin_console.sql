-- Platform administration. Apply after 20261205000000_portfolio_and_visa_programs.sql.
-- All provisioning RPCs are service_role-only and are called after server-side
-- platform_admins membership verification in the Next.js server.

create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete restrict,
  created_at timestamptz not null default pg_catalog.now(),
  created_by uuid references auth.users(id) on delete set null
);
alter table public.platform_admins enable row level security;
revoke all on public.platform_admins from public, anon, authenticated, service_role;
grant select, insert, delete on public.platform_admins to service_role;

create table public.platform_domain_challenges (
  domain_id uuid primary key references public.tenant_domains(id) on delete cascade,
  token_hash text not null check (token_hash ~ '^[a-f0-9]{64}$'),
  expires_at timestamptz not null,
  created_at timestamptz not null default pg_catalog.now()
);
alter table public.platform_domain_challenges enable row level security;
revoke all on public.platform_domain_challenges from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.platform_domain_challenges to service_role;

create table public.platform_audit_events (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action in ('tenant.created','tenant.status_changed','domain.challenge_issued','domain.verified','domain.deleted')),
  tenant_id uuid references public.tenants(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default pg_catalog.now()
);
create index platform_audit_events_created_idx on public.platform_audit_events(created_at desc);
alter table public.platform_audit_events enable row level security;
revoke all on public.platform_audit_events from public, anon, authenticated, service_role;
grant select, insert on public.platform_audit_events to service_role;

-- One-time root-admin bootstrap. The caller is required to be the server-only
-- Supabase service role; the target must already have a confirmed Auth email.
create or replace function public.bootstrap_platform_admin(p_verified_email text)
returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare v_user_id uuid; v_name text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Bootstrap is restricted to the trusted server service role' using errcode='42501';
  end if;
  if p_verified_email is null or pg_catalog.length(pg_catalog.btrim(p_verified_email)) > 254
     or p_verified_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid confirmed email is required' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('safari-platform-admin-bootstrap', 0));
  if exists(select 1 from public.platform_admins) then
    raise exception 'A platform administrator is already configured' using errcode='23505';
  end if;
  select u.id, coalesce(u.raw_user_meta_data->>'name',u.raw_user_meta_data->>'full_name')
    into v_user_id,v_name
    from auth.users u
   where pg_catalog.lower(u.email)=pg_catalog.lower(pg_catalog.btrim(p_verified_email))
     and u.email_confirmed_at is not null;
  if v_user_id is null then raise exception 'No confirmed Auth user matches this email' using errcode='23503'; end if;
  insert into public.profiles(id,display_name) values(v_user_id,v_name) on conflict(id) do nothing;
  insert into public.platform_admins(user_id,created_by) values(v_user_id,v_user_id);
  return v_user_id;
end
$function$;
revoke all on function public.bootstrap_platform_admin(text) from public, anon, authenticated, service_role;
grant execute on function public.bootstrap_platform_admin(text) to service_role;

create or replace function public.platform_provision_tenant(p_name text,p_slug text,p_owner_email text)
returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare v_owner_id uuid; v_tenant_id uuid; v_owner_name text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Trusted service role required' using errcode='42501'; end if;
  if p_name is null or pg_catalog.length(pg_catalog.btrim(p_name)) not between 2 and 160 then
    raise exception 'Company name must be 2 to 160 characters' using errcode='22023';
  end if;
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or pg_catalog.length(p_slug)>80 then
    raise exception 'Company slug must use lowercase letters, numbers, and hyphens' using errcode='22023';
  end if;
  if p_owner_email is null or pg_catalog.length(pg_catalog.btrim(p_owner_email))>254
     or p_owner_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid owner email is required' using errcode='22023';
  end if;
  select u.id,coalesce(u.raw_user_meta_data->>'name',u.raw_user_meta_data->>'full_name')
    into v_owner_id,v_owner_name from auth.users u
   where pg_catalog.lower(u.email)=pg_catalog.lower(pg_catalog.btrim(p_owner_email))
     and u.email_confirmed_at is not null;
  if v_owner_id is null then raise exception 'Owner must have a confirmed account first' using errcode='23503'; end if;
  insert into public.profiles(id,display_name) values(v_owner_id,v_owner_name) on conflict(id) do nothing;
  insert into public.tenants(name,slug) values(pg_catalog.btrim(p_name),p_slug) returning id into v_tenant_id;
  insert into public.tenant_memberships(tenant_id,user_id,role,status) values(v_tenant_id,v_owner_id,'owner','active');
  insert into public.tenant_settings(tenant_id,key,value,is_public) values
    (v_tenant_id,'branding','{"primary_color":"#155eef","secondary_color":"#a5824c","logo_url":""}'::jsonb,true),
    (v_tenant_id,'contact','{"email":"","phone":"","whatsapp":""}'::jsonb,true),
    (v_tenant_id,'social','{"website":"","instagram":"","facebook":""}'::jsonb,true),
    (v_tenant_id,'seo','{"title":"","description":""}'::jsonb,true);
  return v_tenant_id;
end
$function$;
revoke all on function public.platform_provision_tenant(text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.platform_provision_tenant(text,text,text) to service_role;

create or replace function public.platform_issue_domain_challenge(
  p_tenant_id uuid,p_domain text,p_token_hash text,p_domain_id uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare v_domain_id uuid;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Trusted service role required' using errcode='42501'; end if;
  if p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid token hash' using errcode='22023'; end if;
  if p_domain_id is null then
    if p_tenant_id is null or p_domain is null or p_domain<>pg_catalog.lower(pg_catalog.btrim(p_domain))
      or pg_catalog.length(p_domain) not between 3 and 253
      or p_domain !~ '^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' then
      raise exception 'Enter a valid normalized domain without scheme or path' using errcode='22023';
    end if;
    if not exists(select 1 from public.tenants where id=p_tenant_id and is_active) then
      raise exception 'Active tenant not found' using errcode='23503';
    end if;
    insert into public.tenant_domains(tenant_id,domain,verification_status,verified_at)
      values(p_tenant_id,p_domain,'pending',null) returning id into v_domain_id;
  else
    select d.id into v_domain_id from public.tenant_domains d
      where d.id=p_domain_id and d.verification_status='pending' and d.verified_at is null for update;
    if v_domain_id is null then raise exception 'Pending domain not found' using errcode='23503'; end if;
  end if;
  insert into public.platform_domain_challenges(domain_id,token_hash,expires_at)
    values(v_domain_id,p_token_hash,pg_catalog.now()+interval '24 hours')
    on conflict(domain_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at,created_at=pg_catalog.now();
  return v_domain_id;
end
$function$;
revoke all on function public.platform_issue_domain_challenge(uuid,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.platform_issue_domain_challenge(uuid,text,text,uuid) to service_role;

create or replace function public.platform_mark_domain_verified(p_domain_id uuid,p_verified_token_hash text)
returns void
language plpgsql security definer set search_path = ''
as $function$
declare v_token_hash text;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Trusted service role required' using errcode='42501'; end if;
  select c.token_hash into v_token_hash from public.platform_domain_challenges c
    where c.domain_id=p_domain_id and c.expires_at>pg_catalog.now() for update;
  if v_token_hash is null or v_token_hash is distinct from p_verified_token_hash then
    raise exception 'Domain challenge is invalid or expired' using errcode='42501';
  end if;
  update public.tenant_domains set verification_status='verified',verified_at=pg_catalog.now()
    where id=p_domain_id and verification_status='pending' and verified_at is null;
  if not found then raise exception 'Pending domain not found' using errcode='23503'; end if;
  delete from public.platform_domain_challenges where domain_id=p_domain_id;
end
$function$;
revoke all on function public.platform_mark_domain_verified(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.platform_mark_domain_verified(uuid,text) to service_role;

create or replace function public.platform_set_tenant_active(p_tenant_id uuid,p_is_active boolean)
returns void language plpgsql security definer set search_path = ''
as $function$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Trusted service role required' using errcode='42501'; end if;
  if p_tenant_id is null or p_is_active is null then raise exception 'Tenant and status are required' using errcode='22004'; end if;
  update public.tenants set is_active=p_is_active where id=p_tenant_id;
  if not found then raise exception 'Tenant not found' using errcode='23503'; end if;
end
$function$;
revoke all on function public.platform_set_tenant_active(uuid,boolean) from public, anon, authenticated, service_role;
grant execute on function public.platform_set_tenant_active(uuid,boolean) to service_role;

create or replace function public.platform_delete_domain(p_domain_id uuid)
returns uuid language plpgsql security definer set search_path = ''
as $function$
declare v_tenant_id uuid;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Trusted service role required' using errcode='42501'; end if;
  delete from public.tenant_domains where id=p_domain_id returning tenant_id into v_tenant_id;
  if v_tenant_id is null then raise exception 'Domain not found' using errcode='23503'; end if;
  return v_tenant_id;
end
$function$;
revoke all on function public.platform_delete_domain(uuid) from public, anon, authenticated, service_role;
grant execute on function public.platform_delete_domain(uuid) to service_role;
