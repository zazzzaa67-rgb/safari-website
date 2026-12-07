-- Secure owner handoff from the platform console. Apply after
-- 20261206000000_platform_admin_console.sql.

alter table public.platform_audit_events
  drop constraint if exists platform_audit_events_action_check;
alter table public.platform_audit_events
  add constraint platform_audit_events_action_check
  check (action in (
    'tenant.created',
    'tenant.status_changed',
    'tenant.owner_transferred',
    'domain.challenge_issued',
    'domain.verified',
    'domain.deleted'
  ));

create or replace function public.platform_transfer_tenant_ownership(
  p_tenant_id uuid,
  p_new_owner_email text,
  p_actor_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_tenant_name text;
  v_new_owner_id uuid;
  v_new_owner_name text;
  v_previous_owner_ids uuid[];
  v_email text;
begin
  if auth.role() is distinct from 'service_role' then
    raise exception 'Trusted service role required' using errcode = '42501';
  end if;
  if p_tenant_id is null or p_actor_user_id is null
     or p_new_owner_email is null
     or pg_catalog.length(pg_catalog.btrim(p_new_owner_email)) > 254
     or p_new_owner_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Tenant, platform administrator, and valid owner email are required'
      using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.platform_admins where user_id = p_actor_user_id
  ) then
    raise exception 'Platform administrator required' using errcode = '42501';
  end if;

  v_email := pg_catalog.lower(pg_catalog.btrim(p_new_owner_email));
  select t.name into v_tenant_name
    from public.tenants t
   where t.id = p_tenant_id and t.slug = 'safari-travel' and t.is_active
   for update;
  if v_tenant_name is null then
    raise exception 'Active company not found' using errcode = '23503';
  end if;

  select u.id,
         coalesce(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name')
    into v_new_owner_id, v_new_owner_name
    from auth.users u
   where pg_catalog.lower(u.email) = v_email
     and u.email_confirmed_at is not null;
  if v_new_owner_id is null then
    raise exception 'No confirmed account matches this email. Invite the client and have them confirm their email first.'
      using errcode = '23503';
  end if;

  perform 1
    from public.tenant_memberships m
   where m.tenant_id = p_tenant_id
   order by m.user_id
   for update;

  if exists (
    select 1 from public.tenant_memberships m
     where m.tenant_id = p_tenant_id
       and m.user_id = v_new_owner_id
       and m.role = 'owner'
       and m.status = 'active'
  ) then
    raise exception 'This user is already the active company owner' using errcode = '22023';
  end if;

  select coalesce(pg_catalog.array_agg(m.user_id), array[]::uuid[])
    into v_previous_owner_ids
    from public.tenant_memberships m
   where m.tenant_id = p_tenant_id and m.role = 'owner' and m.status = 'active';

  insert into public.profiles(id, display_name)
    values (v_new_owner_id, v_new_owner_name)
    on conflict (id) do nothing;

  -- Promote the target first, so the last-owner guard always sees an active owner.
  insert into public.tenant_memberships(tenant_id, user_id, role, status)
    values (p_tenant_id, v_new_owner_id, 'owner', 'active')
    on conflict (tenant_id, user_id) do update
      set role = 'owner', status = 'active', updated_at = pg_catalog.now();

  update public.tenant_memberships
     set role = 'admin', updated_at = pg_catalog.now()
   where tenant_id = p_tenant_id
     and role = 'owner'
     and user_id <> v_new_owner_id;

  insert into public.platform_audit_events(actor_user_id, action, tenant_id, details)
    values (
      p_actor_user_id,
      'tenant.owner_transferred',
      p_tenant_id,
      pg_catalog.jsonb_build_object(
        'new_owner_email', v_email,
        'new_owner_user_id', v_new_owner_id,
        'previous_owner_user_ids', v_previous_owner_ids
      )
    );

  return v_new_owner_id;
end
$function$;

revoke all on function public.platform_transfer_tenant_ownership(uuid, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.platform_transfer_tenant_ownership(uuid, text, uuid)
  to service_role;

comment on function public.platform_transfer_tenant_ownership(uuid, text, uuid)
  is 'Platform-console-only atomic ownership handoff. Requires server-side platform-admin verification and a confirmed Auth email.';
