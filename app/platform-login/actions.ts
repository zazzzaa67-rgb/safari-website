"use server";

import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { LoginState } from "@/app/login/actions";

export async function platformSignIn(_previousState: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password || email.length > 254 || password.length > 256) return { error: "اكتب البريد الإلكتروني وكلمة المرور بشكل صحيح." };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "تعذر تسجيل الدخول. راجع البريد وكلمة المرور." };

  const { data: platformAdmin, error: roleError } = await createSupabaseAdminClient()
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();
  if (roleError || !platformAdmin) {
    await supabase.auth.signOut();
    return { error: "هذا الحساب غير مخوّل لإدارة المنصة. استخدم صفحة دخول الشركة أو تواصل مع مسؤول المنصة." };
  }
  redirect("/platform");
}

export async function platformSignOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/platform-login");
}
