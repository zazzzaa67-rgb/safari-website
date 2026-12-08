import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { AdminNavigation } from "@/components/admin/AdminNavigation";
import { requireActiveMembership } from "@/lib/server/admin-context";

const roleLabels: Record<string, string> = {
  owner: "مالك الشركة",
  admin: "مدير",
  editor: "محرر محتوى",
  staff: "فريق خدمة العملاء",
};

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const context = await requireActiveMembership();
  return <div className="workspace-shell">
    <aside className="workspace-sidebar">
      <Link className="workspace-brand" href="/">سفاري <span>إدارة الرحلات</span></Link>
      <div className="workspace-company"><small>الشركة الحالية</small><strong>{context.tenant?.name ?? "لا توجد عضوية نشطة"}</strong></div>
      <AdminNavigation />
      <div className="workspace-sidebar-bottom"><Link href="/">معاينة الموقع ↗</Link><form action={signOut}><button type="submit">تسجيل الخروج</button></form></div>
    </aside>
    <main className="workspace-main"><header className="workspace-topbar"><span>{context.tenant?.name ?? "مساحة الشركة"}</span><span className="workspace-role">{roleLabels[context.membership?.role ?? ""] ?? "بانتظار تفعيل العضوية"}</span></header>{children}</main>
  </div>;
}
