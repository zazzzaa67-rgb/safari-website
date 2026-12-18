import Link from "next/link";
import { requireActiveMembership } from "@/lib/server/admin-context";
import { VisitsChart } from "@/app/admin/components/VisitsChart";

export const dynamic = "force-dynamic";
export const metadata = { title: "نظرة عامة | إدارة سفاري" };

function metric(value: number | null) {
  return new Intl.NumberFormat("ar-EG").format(value ?? 0);
}

export default async function AdminOverviewPage() {
  const { supabase, membership, tenant } = await requireActiveMembership();
  if (!membership || !tenant) return <section className="workspace-page"><div className="workspace-empty"><span>✦</span><h1>لوحة سفاري جاهزة لك</h1><p>أنشئ حساب المستخدم وأكّد بريده، ثم عيّنه كمالك أول للشركة عبر خطوة التهيئة في README.</p></div></section>;

  const today = new Date();
  const rangeStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - 13));
  const weekdays = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  const fromDate = rangeStart.toISOString().slice(0, 10);
  const [{ count: totalPrograms }, { count: publishedPrograms }, { count: totalInquiries }, { count: newInquiries }, { count: attendedInquiries }, { data: visits, error: visitsError }] = await Promise.all([
    supabase.from("travel_packages").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id),
    supabase.from("travel_packages").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("is_published", true),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("status", "new"),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("tenant_id", tenant.id).in("status", ["replied", "closed"]),
    supabase.from("tenant_daily_visitors").select("visit_date").eq("tenant_id", tenant.id).gte("visit_date", fromDate),
  ]);

  const responseRate = totalInquiries ? Math.round(((attendedInquiries ?? 0) / totalInquiries) * 100) : 0;
  const visitsByDate = new Map<string, number>();
  for (const visit of visits ?? []) visitsByDate.set(visit.visit_date, (visitsByDate.get(visit.visit_date) ?? 0) + 1);
  const chartData = Array.from({ length: 14 }, (_, index) => {
    const date = new Date(rangeStart);
    date.setUTCDate(rangeStart.getUTCDate() + index);
    const day = date.toISOString().slice(0, 10);
    return { label: weekdays[date.getUTCDay()], value: visitsByDate.get(day) ?? 0 };
  });

  return <section className="workspace-page">
    <div className="workspace-page-heading"><div><span className="workspace-overline">أهلًا بك في سفاري</span><h1>نظرة عامة</h1><p>تابع أداء الشركة واستفسارات العملاء من مكان واحد.</p></div><Link className="workspace-primary-link" href="/admin/programs">＋ أضف برنامجًا</Link></div>
    <div className="workspace-metrics">
      <article className="workspace-metric"><span className="workspace-metric-icon">✉</span><small>كل الاستفسارات</small><strong>{metric(totalInquiries)}</strong><span className="workspace-metric-note">{metric(newInquiries ?? 0)} استفسارات جديدة</span></article>
      <article className="workspace-metric"><span className="workspace-metric-icon">✦</span><small>البرامج المنشورة</small><strong>{metric(publishedPrograms)}</strong><span className="workspace-metric-note">من {metric(totalPrograms)} برنامج</span></article>
      <article className="workspace-metric"><span className="workspace-metric-icon">◷</span><small>معدل متابعة الاستفسارات</small><strong>{metric(responseRate)}٪</strong><span className="workspace-metric-note">تم الرد عليها أو إغلاقها</span></article>
      <article className="workspace-metric"><span className="workspace-metric-icon">⌁</span><small>زوار آخر 14 يومًا</small><strong>{metric(visits?.length ?? null)}</strong><span className="workspace-metric-note">زائر فريد تقديري يوميًا</span></article>
    </div>
    <div className="workspace-dashboard-grid">
      <section className="workspace-panel workspace-chart-panel"><div className="workspace-panel-heading"><div><h2>حركة الزيارات</h2><p>زوار فريدون تقديريًا خلال آخر أسبوعين</p></div><span className="workspace-chart-period">14 يوم</span></div>
        {visitsError ? <div className="workspace-inline-notice">إحصاءات الزيارات تحتاج إلى تطبيق Migration لوحة الإدارة.</div> : <VisitsChart data={chartData} />}
      </section>
      <section className="workspace-panel workspace-shortcuts"><div className="workspace-panel-heading"><div><h2>إنجاز سريع</h2><p>خطوات إدارة يومية</p></div></div>
        <Link href="/admin/inquiries"><span>✉</span><div><strong>راجع استفسارات العملاء</strong><small>{metric(newInquiries ?? 0)} استفسار يحتاج متابعة</small></div><b>←</b></Link>
        <Link href="/admin/programs"><span>✦</span><div><strong>أضف برنامجًا جديدًا</strong><small>حدّث عروض الحج والعمرة والرحلات</small></div><b>←</b></Link>
        <Link href="/admin/settings"><span>⚙</span><div><strong>حدّث بيانات الشركة</strong><small>التواصل والهوية البصرية</small></div><b>←</b></Link>
      </section>
    </div>
    <p className="workspace-metric-disclaimer">الزيارات محسوبة كتقدير لزوار يوميين فريدين، ولا يتم حفظ عنوان IP الخام.</p>
  </section>;
}
