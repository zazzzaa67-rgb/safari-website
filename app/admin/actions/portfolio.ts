"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActiveMembership } from "@/lib/server/admin-context";

function field(form: FormData, name: string) { return String(form.get(name) ?? "").trim().slice(0, 80); }

export async function setPortfolioPublished(form: FormData) {
  const tenantId = field(form, "tenant_id"); const id = field(form, "item_id");
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");
  await supabase.from("portfolio_items").update({ is_published: form.get("published") === "true" }).eq("tenant_id", tenantId).eq("id", id);
  revalidatePath("/admin/programs"); revalidatePath("/");
}

export async function deletePortfolioItem(form: FormData) {
  const tenantId = field(form, "tenant_id"); const id = field(form, "item_id");
  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "editor"]);
  if (!membership) redirect("/admin/programs?error=permission");
  const { data: item } = await supabase.from("portfolio_items").select("image_url").eq("tenant_id", tenantId).eq("id", id).maybeSingle();
  if (!item) redirect("/admin/programs?error=photo-missing");
  const { error } = await supabase.from("portfolio_items").delete().eq("tenant_id", tenantId).eq("id", id);
  if (error) redirect("/admin/programs?error=photo-delete");
  const marker = "/storage/v1/object/public/tenant-media/"; const index = item.image_url.indexOf(marker);
  if (index >= 0) await supabase.storage.from("tenant-media").remove([decodeURIComponent(item.image_url.slice(index + marker.length))]);
  revalidatePath("/admin/programs"); revalidatePath("/");
}
