-- Restore only the server-side columns needed to list tenant owners in the
-- platform console. The service-role key remains server-only; RLS is unchanged.
grant select (tenant_id, user_id, role)
  on table public.tenant_memberships to service_role;

grant select (id, display_name)
  on table public.profiles to service_role;
