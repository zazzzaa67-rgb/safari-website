"use server";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

export async function signIn(_previousState: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password || email.length > 254 || password.length > 256) {
    return { error: "اكتب البريد الإلكتروني وكلمة المرور بشكل صحيح." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "تعذر تسجيل الدخول. راجع البريد وكلمة المرور أو تأكد من إنشاء الحساب." };

  const [{ data: membership }, { data: platformAdmin }] = await Promise.all([
    supabase.from("tenant_memberships").select("tenant_id").eq("user_id", signInData.user.id).eq("status", "active").limit(1).maybeSingle(),
    createSupabaseAdminClient().from("platform_admins").select("user_id").eq("user_id", signInData.user.id).maybeSingle(),
  ]);
  if (!membership) {
    await supabase.auth.signOut();
    return { error: platformAdmin ? "هذا حساب مسؤول المنصة. استخدم صفحة دخوله المنفصلة." : "هذا الحساب غير مرتبط بعضوية شركة نشطة." };
  }
  redirect("/admin");
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
