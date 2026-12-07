import Link from "next/link";
import { requirePlatformAdmin } from "@/lib/server/platform-admin";

export default async function PlatformOverview() {
  const { admin } = await requirePlatformAdmin();
  const [tenants, active, domains, pending] = await Promise.all([
    admin.from("tenants").select("id", { count: "exact", head: true }),
    admin.from("tenants").select("id", { count: "exact", head: true }).eq("is_active", true),
    admin.from("tenant_domains").select("id", { count: "exact", head: true }).eq("verification_status", "verified"),
    admin.from("tenant_domains").select("id", { count: "exact", head: true }).eq("verification_status", "pending"),
  ]);
  const errors = [tenants.error, active.error, domains.error, pending.error].filter(Boolean);
  if (errors.length) throw new Error("تعذر تحميل ملخص المنصة. تأكد من تطبيق Migration لوحة المنصة.");
  const stats = [["إجمالي الشركات", tenants.count ?? 0], ["الشركات النشطة", active.count ?? 0], ["دومينات موثقة", domains.count ?? 0], ["بانتظار التوثيق", pending.count ?? 0]] as const;
  return <section className="platform-content">
    <div className="platform-heading"><div><span className="platform-eyebrow">إدارة SaaS</span><h1>لوحة المنصة</h1><p>إدارة الشركات ونطاقاتها من مكان واحد.</p></div><Link className="platform-primary" href="/platform/tenants">إضافة شركة جديدة</Link></div>
    <div className="platform-stat-grid">{stats.map(([label, value]) => <article className="platform-stat" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
    <div className="platform-card"><h2>ابدأ من هنا</h2><p>أنشئ مساحة شركة، اربط حساب المالك المؤكد، ثم أضف دوميناً وتحقق من ملكيته عبر سجل DNS.</p><div className="platform-actions"><Link href="/platform/tenants">إدارة الشركات ←</Link><Link href="/platform/domains">إدارة الدومينات ←</Link></div></div>
  </section>;
}
