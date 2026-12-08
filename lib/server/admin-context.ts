import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const tenantRoles = ["owner", "admin", "editor", "staff"] as const;
export type TenantRole = (typeof tenantRoles)[number];

export const requireActiveMembership = cache(async (tenantId?: string, allowedRoles?: readonly TenantRole[]) => {
  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = typeof claims?.claims.sub === "string" ? claims.claims.sub : null;
  if (!userId) redirect("/login");

  let membershipQuery = supabase
    .from("tenant_memberships")
    .select("tenant_id, role")
    .eq("user_id", userId)
    .eq("status", "active");
  if (tenantId) membershipQuery = membershipQuery.eq("tenant_id", tenantId);

  const { data: memberships, error } = await membershipQuery;
  if (error) throw new Error("تعذر التحقق من عضوية الشركة.");
  const membership = memberships?.find((row) => !allowedRoles || allowedRoles.includes(row.role as TenantRole));
  if (!membership) return { supabase, userId, memberships: memberships ?? [], membership: null, tenant: null };

  const { data: tenant, error: tenantError } = await supabase
    .from("tenants")
    .select("id, name, slug")
    .eq("id", membership.tenant_id)
    .single();
  if (tenantError || !tenant) throw new Error("تعذر تحميل بيانات الشركة.");

  return { supabase, userId, memberships: memberships ?? [], membership, tenant };
});
