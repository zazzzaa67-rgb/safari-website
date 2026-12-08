"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/server/admin-context";
import { publicTenantContentTag, tenantHostResolutionTag } from "@/lib/server/cache-tags";

function field(formData: FormData, key: string, max: number) {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function safeUrl(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}

export async function updateCompanySettings(formData: FormData) {
  const tenantId = field(formData, "tenant_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin"]);
  if (!membership) redirect("/admin/settings?error=permission");

  const name = field(formData, "name", 160);
  const primary = field(formData, "primary_color", 7);
  const secondary = field(formData, "secondary_color", 7);
  const email = field(formData, "contact_email", 254).toLowerCase();
  const phone = field(formData, "contact_phone", 30);
  const whatsapp = field(formData, "whatsapp", 30);
  const logoUrl = safeUrl(field(formData, "logo_url", 500));
  const website = safeUrl(field(formData, "website", 500));
  const instagram = safeUrl(field(formData, "instagram", 500));
  const facebook = safeUrl(field(formData, "facebook", 500));
  const seoTitle = field(formData, "seo_title", 120);
  const seoDescription = field(formData, "seo_description", 320);
  if (name.length < 2 || !/^#[0-9a-fA-F]{6}$/.test(primary) || !/^#[0-9a-fA-F]{6}$/.test(secondary)
    || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) redirect("/admin/settings?error=validation");

  const { error: tenantError } = await supabase.from("tenants").update({ name }).eq("id", tenantId);
  if (tenantError) redirect("/admin/settings?error=save");

  const rows = [
    { tenant_id: tenantId, key: "branding", is_public: true, value: { logo_url: logoUrl, primary_color: primary, secondary_color: secondary } },
    { tenant_id: tenantId, key: "contact", is_public: true, value: { email, phone, whatsapp } },
    { tenant_id: tenantId, key: "social", is_public: true, value: { website, instagram, facebook } },
    { tenant_id: tenantId, key: "seo", is_public: true, value: { title: seoTitle, description: seoDescription } },
  ];
  const { error } = await supabase.from("tenant_settings").upsert(rows, { onConflict: "tenant_id,key" });
  if (error) redirect("/admin/settings?error=save");
  updateTag(publicTenantContentTag(tenantId));
  updateTag(tenantHostResolutionTag);
  revalidatePath("/admin/settings");
  revalidatePath("/");
  redirect("/admin/settings?saved=1");
}

export async function restoreCompanyBranding(formData: FormData) {
  const tenantId = field(formData, "tenant_id", 36);
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin"]);
  if (!membership) redirect("/admin/settings?error=permission");

  const { data: current } = await supabase.from("tenant_settings").select("value")
    .eq("tenant_id", tenantId).eq("key", "branding").maybeSingle();
  const value = current?.value && typeof current.value === "object" ? current.value as Record<string, unknown> : {};
  const { error } = await supabase.from("tenant_settings").upsert({
    tenant_id: tenantId,
    key: "branding",
    is_public: true,
    value: { ...value, primary_color: "#155eef", secondary_color: "#a5824c" },
  }, { onConflict: "tenant_id,key" });
  if (error) redirect("/admin/settings?error=save");
  updateTag(publicTenantContentTag(tenantId));
  revalidatePath("/admin/settings");
  revalidatePath("/");
  redirect("/admin/settings?reset=1");
}
