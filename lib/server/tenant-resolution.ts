import "server-only";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";

function normalizeHost(host: string | null | undefined) {
  return host?.split(",")[0]?.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "") ?? "";
}

function logResolution(message: string, detail?: string) {
  if (process.env.NODE_ENV !== "production") {
    console.info(`[tenant-resolution] ${message}${detail ? `: ${detail}` : ""}`);
  }
}

export async function resolveTenantForHost(hostHeader: string | null | undefined) {
  const supabase = createSupabaseAdminClient();
  const host = normalizeHost(hostHeader);

  if (host && !["localhost", "127.0.0.1", "::1"].includes(host)) {
    const { data: domain, error: domainError } = await supabase
      .from("tenant_domains")
      .select("tenant_id")
      .eq("domain", host)
      .eq("verification_status", "verified")
      .maybeSingle();
    if (domainError) logResolution("domain lookup failed", domainError.message);

    if (domain?.tenant_id) {
      const { data: tenant, error: tenantError } = await supabase
        .from("tenants")
        .select("id, name, slug")
        .eq("id", domain.tenant_id)
        .eq("is_active", true)
        .maybeSingle();
      if (tenantError) logResolution("verified tenant lookup failed", tenantError.message);
      if (tenant) return tenant;
    }
  }

  if (process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "::1"].includes(host)) {
    const { data: tenant, error } = await supabase
      .from("tenants")
      .select("id, name, slug")
      .eq("slug", "safari-travel")
      .eq("is_active", true)
      .maybeSingle();
    if (error) logResolution("local Safari tenant lookup failed", error.message);
    if (!tenant) logResolution("Safari tenant was not found for local preview", host || "empty host");
    return tenant ?? null;
  }

  logResolution("no verified tenant domain matched the request host", host || "empty host");
  return null;
}
