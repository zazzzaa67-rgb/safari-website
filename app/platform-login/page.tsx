import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { PlatformLoginForm } from "./platform-login-form";

export const metadata = { title: "دخول مسؤول المنصة | سفاري" };
export const dynamic = "force-dynamic";

export default async function PlatformLoginPage() {
  if (!getSupabasePublicConfig()) return <main className="auth-page"><section className="auth-card"><p className="eyebrow">إعداد الاتصال</p><h1>رابط Supabase غير مضبوط</h1><p className="auth-intro">راجع NEXT_PUBLIC_SUPABASE_URL في ملف .env.local ثم أعد تشغيل التطبيق.</p></section></main>;

  const supabase = await createSupabaseServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = typeof claims?.claims.sub === "string" ? claims.claims.sub : null;
  if (userId) {
    const admin = createSupabaseAdminClient();
    const [{ data: platformAdmin }, { data: membership }] = await Promise.all([
      admin.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle(),
      supabase.from("tenant_memberships").select("tenant_id").eq("user_id", userId).eq("status", "active").limit(1).maybeSingle(),
    ]);
    if (platformAdmin) redirect("/platform");
    if (membership) redirect("/admin");
  }

  return <main className="auth-page">
    <section className="auth-card" aria-labelledby="platform-login-title">
      <Link className="auth-brand" href="/">سفاري <span>إدارة المنصة</span></Link>
      <p className="eyebrow">مساحة الإدارة العامة</p>
      <h1 id="platform-login-title">دخول مسؤول المنصة</h1>
      <p className="auth-intro">هذه الصفحة مخصصة لإدارة الشركات والدومينات. صلاحية مسؤول المنصة مطلوبة للدخول.</p>
      <PlatformLoginForm />
      <Link className="auth-home" href="/login">دخول موظفي الشركات</Link>
    </section>
  </main>;
}
