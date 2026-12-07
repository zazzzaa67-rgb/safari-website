"use server";

import { revalidatePath } from "next/cache";
import { requirePlatformAdmin } from "@/lib/server/platform-admin";

export async function createTenant(formData: FormData) {
  const { admin, userId } = await requirePlatformAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim().toLowerCase();
  const ownerEmail = String(formData.get("ownerEmail") ?? "").trim().toLowerCase();
  if (name.length < 2 || name.length > 160 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ownerEmail)) {
    throw new Error("راجع اسم الشركة والرابط المختصر وبريد مالك الحساب.");
  }
  const { data, error } = await admin.rpc("platform_provision_tenant", { p_name: name, p_slug: slug, p_owner_email: ownerEmail });
  if (error) throw new Error(error.message.includes("confirmed account") ? "أنشئ حساب المالك وأكد بريده أولاً." : `تعذر إنشاء الشركة: ${error.message}`);
  await admin.from("platform_audit_events").insert({ actor_user_id: userId, action: "tenant.created", tenant_id: data, details: { slug } });
  revalidatePath("/platform");
  revalidatePath("/platform/tenants");
}

export async function setTenantStatus(formData: FormData) {
  const { admin, userId } = await requirePlatformAdmin();
  const tenantId = String(formData.get("tenantId") ?? "");
  const isActive = String(formData.get("isActive") ?? "") === "true";
  if (!/^[0-9a-f-]{36}$/i.test(tenantId)) throw new Error("معرّف الشركة غير صالح.");
  const { error } = await admin.rpc("platform_set_tenant_active", { p_tenant_id: tenantId, p_is_active: isActive });
  if (error) throw new Error(`تعذر تحديث حالة الشركة: ${error.message}`);
  await admin.from("platform_audit_events").insert({ actor_user_id: userId, action: "tenant.status_changed", tenant_id: tenantId, details: { is_active: isActive } });
  revalidatePath("/platform");
  revalidatePath("/platform/tenants");
}
