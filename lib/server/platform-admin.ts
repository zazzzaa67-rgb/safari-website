import "server-only";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function requirePlatformAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = !error && typeof data?.claims.sub === "string" ? data.claims.sub : null;
  if (!userId) redirect("/platform-login");

  const admin = createSupabaseAdminClient();
  const { data: platformAdmin, error: lookupError } = await admin
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (lookupError) throw new Error("تعذر التحقق من صلاحية مسؤول المنصة. تأكد من تطبيق Migration لوحة المنصة.");
  if (!platformAdmin) redirect("/admin");

  return { userId, admin };
}
