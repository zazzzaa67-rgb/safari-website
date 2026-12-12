import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { LoginForm } from "./login-form";

export const metadata = { title: "دخول الإدارة | سفاري" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ password_set?: string }> }) {
  const params = await searchParams;
  if (!getSupabasePublicConfig()) {
    return (
      <main className="auth-page">
        <section className="auth-card" aria-labelledby="login-title">
          <p className="eyebrow">إعداد الاتصال</p>
          <h1 id="login-title">رابط Supabase غير مضبوط</h1>
          <p className="auth-intro">تأكد أن NEXT_PUBLIC_SUPABASE_URL في ملف .env.local هو Project URL كامل ويبدأ بـ https://، ثم أعد تشغيل خادم التطوير.</p>
        </section>
      </main>
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = typeof data?.claims.sub === "string" ? data.claims.sub : null;
  if (userId) {
    const { data: membership } = await supabase.from("tenant_memberships").select("tenant_id").eq("user_id", userId).eq("status", "active").limit(1).maybeSingle();
    if (membership) redirect("/admin");
    const admin = createSupabaseAdminClient();
    const { data: platformAdmin } = await admin.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle();
    if (platformAdmin) redirect("/platform");
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="login-title">
        <Link className="auth-brand" href="/">سفاري <span>إدارة الشركة</span></Link>
        <p className="eyebrow">مساحة فريق العمل</p>
        <h1 id="login-title">تسجيل الدخول</h1>
        <p className="auth-intro">استخدم حسابًا أضافه مسؤول الشركة. إنشاء الحسابات غير متاح من هذه الصفحة.</p>
        {params.password_set === "1" && <p className="auth-success-notice" role="status">تم إنشاء كلمة المرور. إذا لم تفتح لوحة الشركة، فمسؤول المنصة يحتاج إلى تفعيل عضويتك أولًا.</p>}
        <LoginForm />
        <Link className="auth-home" href="/platform-login">دخول مسؤول المنصة</Link>
        <Link className="auth-home" href="/">العودة إلى الموقع</Link>
      </section>
    </main>
  );
}
