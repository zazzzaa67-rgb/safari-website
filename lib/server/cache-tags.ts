export const tenantHostResolutionTag = "tenant-host-resolution";

export function publicTenantContentTag(tenantId: string) {
  return `public-tenant-content:${tenantId}`;
}
