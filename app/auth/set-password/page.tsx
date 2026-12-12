import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PasswordForm } from "./password-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "إنشاء كلمة المرور | سفاري" };

export default async function SetPasswordPage() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims.sub) redirect("/auth/error");

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card" aria-labelledby="set-password-title">
        <Link className="auth-brand" href="/">سفاري <span>إدارة الشركة</span></Link>
        <p className="eyebrow">تفعيل الحساب</p>
        <h1 id="set-password-title">أنشئ كلمة المرور</h1>
        <p className="auth-intro">اختر كلمة مرور لحسابك لإكمال قبول الدعوة. إذا لم تُفعّل عضويتك في الشركة بعد، ستتمكن من تسجيل الدخول فور تفعيلها.</p>
        <PasswordForm />
        <Link className="auth-home" href="/login">العودة إلى تسجيل الدخول</Link>
      </section>
    </main>
  );
}
