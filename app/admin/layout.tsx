import { Suspense } from "react";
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

function SidebarLoading() {
  return <aside className="workspace-sidebar workspace-shell-loading" aria-hidden="true">
    <div className="workspace-loading-block workspace-loading-brand" />
    <div className="workspace-loading-block workspace-loading-company" />
    <div className="workspace-loading-nav"><i /><i /><i /><i /><i /></div>
  </aside>;
}

function TopbarLoading() {
  return <div className="workspace-topbar workspace-shell-topbar-loading" aria-hidden="true"><i /><i /></div>;
}

async function AdminSidebar() {
  const context = await requireActiveMembership();
  return <aside className="workspace-sidebar">
    <Link className="workspace-brand" href="/">سفاري <span>إدارة الرحلات</span></Link>
    <div className="workspace-company"><small>الشركة الحالية</small><strong>{context.tenant?.name ?? "لا توجد عضوية نشطة"}</strong></div>
    <AdminNavigation />
    <div className="workspace-sidebar-bottom"><Link href="/">معاينة الموقع ?</Link><form action={signOut}><button type="submit">تسجيل الخروج</button></form></div>
  </aside>;
}

async function AdminTopbar() {
  const context = await requireActiveMembership();
  return <header className="workspace-topbar"><span>{context.tenant?.name ?? "مساحة الشركة"}</span><span className="workspace-role">{roleLabels[context.membership?.role ?? ""] ?? "بانتظار تفعيل العضوية"}</span></header>;
}

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="workspace-shell">
    <Suspense fallback={<SidebarLoading />}><AdminSidebar /></Suspense>
    <main className="workspace-main">
      <Suspense fallback={<TopbarLoading />}><AdminTopbar /></Suspense>
      {children}
    </main>
  </div>;
}
