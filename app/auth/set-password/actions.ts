"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type SetPasswordState = { error?: string };

export async function setPassword(_previousState: SetPasswordState, formData: FormData): Promise<SetPasswordState> {
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("password_confirmation") ?? "");

  if (password.length < 10 || password.length > 128) return { error: "كلمة المرور يجب أن تكون بين 10 و128 حرفًا." };
  if (password !== confirmation) return { error: "كلمتا المرور غير متطابقتين." };

  const supabase = await createSupabaseServerClient();
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims();
  const userId = typeof claimsData?.claims.sub === "string" ? claimsData.claims.sub : null;
  if (claimsError || !userId) {
    return { error: "انتهت صلاحية رابط الدعوة. اطلب من مسؤول الشركة إرسال دعوة جديدة." };
  }

  const { error: updateError } = await supabase.auth.updateUser({ password });
  if (updateError) return { error: "تعذر حفظ كلمة المرور. أعد المحاولة أو اطلب رابطًا جديدًا." };

  const { data: membership } = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("status", "active")
    .limit(1)
    .maybeSingle();

  if (membership) redirect("/admin");

  await supabase.auth.signOut();
  redirect("/login?password_set=1");
}
