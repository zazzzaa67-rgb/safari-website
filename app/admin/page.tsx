import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { signOut } from "@/app/login/actions";

const roleNames: Record<string, string> = {
  owner: "مالك الشركة",
  admin: "مدير",
  editor: "محرر محتوى",
  staff: "موظف",
};

export const metadata = { title: "إدارة سفاري" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  redirect("/admin/overview");
  if (!getSupabasePublicConfig()) redirect("/login");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (typeof userId !== "string") redirect("/login");

  const { data: memberships, error } = await supabase
    .from("tenant_memberships")
    .select("tenant_id, role")
    .eq("user_id", userId)
    .eq("status", "active");

  const tenantIds = (memberships ?? []).map((membership) => membership.tenant_id);
  const { data: tenants } = tenantIds.length
    ? await supabase.from("tenants").select("id, name, slug").in("id", tenantIds)
    : { data: [] };
  const tenantById = new Map((tenants ?? []).map((tenant) => [tenant.id, tenant]));

  return (
    <main className="admin-page">
      <header className="admin-header">
        <Link className="auth-brand" href="/">سفاري <span>لوحة الإدارة</span></Link>
        <form action={signOut}><button className="admin-signout" type="submit">تسجيل الخروج</button></form>
      </header>
      <section className="admin-content">
        <p className="eyebrow">إدارة الشركات</p>
        <h1>أهلًا بك في مساحة العمل</h1>
        <p className="auth-intro">تظهر هنا الشركات التي لديك عضوية نشطة فيها.</p>
        {error ? (
          <div className="admin-notice" role="alert">تعذر تحميل العضويات. تأكد من تطبيق Migration وسياسات RLS.</div>
        ) : memberships?.length ? (
          <div className="tenant-list">
            {(memberships ?? []).map((membership) => {
              const tenant = tenantById.get(membership.tenant_id);
              if (!tenant) return null;
              return <article className="tenant-card" key={tenant.id}>
                <div><h2>{tenant.name}</h2><p>/{tenant.slug}</p></div>
                <span className="role-badge">{roleNames[membership.role] ?? membership.role}</span>
              </article>;
            })}
          </div>
        ) : (
          <div className="admin-notice">
            <h2>لا توجد عضوية نشطة لهذا الحساب</h2>
            <p>يجب أن يضيفك مالك الشركة إلى Safari Travel. إذا كنت تجهز أول مالك، أكمل خطوة التهيئة الموضحة في README.</p>
          </div>
        )}
      </section>
    </main>
  );
}
