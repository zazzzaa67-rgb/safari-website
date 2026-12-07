-- Restore only the server-side table grants required by the Next.js app.
-- The previous multi-tenant migration revoked these privileges from service_role.
-- RLS remains enabled; service_role access is limited to trusted server code.

grant select on table
  public.tenants,
  public.tenant_domains,
  public.tenant_settings,
  public.services,
  public.destinations,
  public.travel_packages,
  public.package_images,
  public.package_itinerary_days
to service_role;

grant insert on table public.inquiries to service_role;
