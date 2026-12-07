import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { requireActiveMembership } from "@/lib/server/admin-context";

const navigation = [
  { href: "/admin/overview", label: "نظرة عامة", icon: "⌂" },
  { href: "/admin/programs", label: "البرامج والرحلات", icon: "✦" },
  { href: "/admin/programs#company-portfolio", label: "أعمال الشركة", icon: "▧" },
  { href: "/admin/inquiries", label: "استفسارات العملاء", icon: "✉" },
  { href: "/admin/settings", label: "إعدادات الشركة", icon: "⚙" },
];

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const context = await requireActiveMembership();
  return <div className="workspace-shell">
    <aside className="workspace-sidebar">
      <Link className="workspace-brand" href="/">سفاري <span>إدارة الرحلات</span></Link>
      <div className="workspace-company"><small>الشركة الحالية</small><strong>{context.tenant?.name ?? "لا توجد عضوية نشطة"}</strong></div>
      <nav aria-label="قائمة لوحة الإدارة">{navigation.map((item) => <Link href={item.href} key={item.href}><span aria-hidden="true">{item.icon}</span>{item.label}</Link>)}</nav>
      <div className="workspace-sidebar-bottom"><Link href="/">معاينة الموقع ↗</Link><form action={signOut}><button type="submit">تسجيل الخروج</button></form></div>
    </aside>
    <main className="workspace-main"><header className="workspace-topbar"><span>مساحة عمل سفاري</span><span className="workspace-role">{context.membership?.role ?? "بانتظار تفعيل العضوية"}</span></header>{children}</main>
  </div>;
}
