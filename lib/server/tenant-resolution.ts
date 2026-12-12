import "server-only";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";

function normalizeHost(host: string | null | undefined) {
  const rawHost = host?.split(",")[0]?.trim();
  if (!rawHost) return "";
  // Accept either a hostname or a full URL in SAFARI_DEFAULT_HOST.
  try {
    const candidate = rawHost.includes("://")
      ? new URL(rawHost).hostname
      : rawHost.split(/[/?#]/, 1)[0];
    return candidate.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  } catch {
    return "";
  }
}

function isSafariVercelDefaultHost(host: string) {
  // An explicit production host makes the default URL mapping deterministic,
  // even when Vercel's system environment variables are not exposed.
  const configuredDefaultHost = normalizeHost(process.env.SAFARI_DEFAULT_HOST);
  if (configuredDefaultHost && configuredDefaultHost === host) return true;

  if (process.env.VERCEL_ENV !== "production") return false;
  const vercelHosts = [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL]
    .map(normalizeHost)
    .filter((value) => value.endsWith(".vercel.app"));
  return vercelHosts.includes(host);
}

function logResolution(message: string, detail?: string) {
  console.error(`[tenant-resolution] ${message}${detail ? `: ${detail}` : ""}`);
}

export async function resolveTenantForHost(hostHeader: string | null | undefined) {
  const supabase = createSupabaseAdminClient();
  const host = normalizeHost(hostHeader);

  // Resolve the known production host directly instead of spending an extra
  // round-trip checking the custom-domain table first.
  if (host && isSafariVercelDefaultHost(host)) {
    const { data: tenant, error } = await supabase
      .from("tenants")
      .select("id, name, slug")
      .eq("slug", "safari-travel")
      .eq("is_active", true)
      .maybeSingle();
    if (error) logResolution("production Vercel Safari lookup failed", error.message);
    return tenant ?? null;
  }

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
