"use server";

import { revalidatePath } from "next/cache";
import { requireActiveMembership } from "@/lib/server/admin-context";

const inquiryStatuses = new Set(["new", "in_progress", "replied", "closed"]);

export async function updateInquiryStatus(formData: FormData) {
  const tenantId = String(formData.get("tenant_id") ?? "");
  const inquiryId = String(formData.get("inquiry_id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!inquiryStatuses.has(status)) return;

  const { supabase, membership } = await requireActiveMembership(tenantId, ["owner", "admin", "staff"]);
  if (!membership) return;
  await supabase.from("inquiries").update({ status }).eq("tenant_id", tenantId).eq("id", inquiryId);
  revalidatePath("/admin/inquiries");
  revalidatePath("/admin/overview");
}
