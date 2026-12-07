import Link from "next/link";
import { platformSignOut } from "@/app/platform-login/actions";
import { requirePlatformAdmin } from "@/lib/server/platform-admin";
import "./platform.css";
import "./platform-handoff.css";

const links = [
  ["/platform", "نظرة عامة"],
  ["/platform/tenants", "الشركات"],
  ["/platform/domains", "الدومينات"],
] as const;

export default async function PlatformLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requirePlatformAdmin();
  return <div className="platform-shell" dir="rtl">
    <aside className="platform-sidebar">
      <Link className="platform-brand" href="/platform">سفاري <span>إدارة المنصة</span></Link>
      <nav aria-label="إدارة المنصة">{links.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}</nav>
      <div className="platform-nav-bottom"><Link href="/admin">لوحة شركة Safari</Link><form action={platformSignOut}><button type="submit">تسجيل الخروج</button></form></div>
    </aside>
    <main className="platform-main"><header className="platform-topbar"><span>مساحة مسؤول المنصة</span><span className="platform-chip">صلاحيات عامة</span></header>{children}</main>
  </div>;
}
