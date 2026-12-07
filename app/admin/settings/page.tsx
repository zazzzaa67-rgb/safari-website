import { requireActiveMembership } from "@/lib/server/admin-context";
import { restoreCompanyBranding, updateCompanySettings } from "@/app/admin/actions/settings";
import { BrandColorsEditor } from "@/components/admin/BrandColorsEditor";

export const dynamic = "force-dynamic";
export const metadata = { title: "إعدادات الشركة | إدارة سفاري" };

type JsonSetting = { value: Record<string, unknown> };

export default async function CompanySettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, membership, tenant } = await requireActiveMembership();
  const query = await searchParams;
  if (!membership || !tenant) return <section className="workspace-page"><div className="workspace-empty"><h1>لا توجد عضوية للشركة</h1></div></section>;
  if (!["owner", "admin"].includes(membership.role)) return <section className="workspace-page"><div className="workspace-empty"><h1>إعدادات الشركة للمالك والمدير</h1><p>يمكنك متابعة البرامج والاستفسارات حسب صلاحيات دورك.</p></div></section>;

  const { data } = await supabase.from("tenant_settings").select("key, value").eq("tenant_id", tenant.id);
  const settings = new Map((data ?? []).map((row) => [row.key, row.value as Record<string, unknown>]));
  const branding = settings.get("branding") ?? {};
  const contact = settings.get("contact") ?? {};
  const social = settings.get("social") ?? {};
  const seo = settings.get("seo") ?? {};
  const get = (record: JsonSetting["value"], key: string, fallback = "") => typeof record[key] === "string" ? record[key] as string : fallback;
  const primaryColor = get(branding, "primary_color", "#155eef");
  const secondaryColor = get(branding, "secondary_color", "#a5824c");

  return <section className="workspace-page">
    <div className="workspace-page-heading"><div><span className="workspace-overline">هوية سفاري</span><h1>إعدادات الشركة</h1><p>حدّث بيانات التواصل والهوية والروابط التي تظهر للعملاء.</p></div></div>
    {query.saved && <p className="workspace-form-success" role="status">تم حفظ إعدادات الشركة.</p>}
    {query.reset && <p className="workspace-form-success" role="status">رجعت ألوان سفاري الأصلية، وحافظنا على باقي إعدادات الشركة.</p>}
    {query.error && <p className="workspace-form-alert" role="alert">{query.error === "permission" ? "صلاحية تعديل إعدادات الشركة للمالك والمدير فقط." : "راجع البيانات وحاول الحفظ مرة أخرى."}</p>}
    <form action={updateCompanySettings} className="workspace-panel workspace-data-form settings-form">
      <input type="hidden" name="tenant_id" value={tenant.id} />
      <section><div className="settings-section-heading"><span>01</span><div><h2>بيانات الشركة</h2><p>تظهر في مساحة الإدارة ومعلومات التواصل.</p></div></div><div className="workspace-form-grid"><label>اسم الشركة<input name="name" required minLength={2} maxLength={160} defaultValue={tenant.name} /></label><label>رابط الشعار<input name="logo_url" type="url" maxLength={500} defaultValue={get(branding, "logo_url")} placeholder="https://..." /></label></div></section>
      <section><div className="settings-section-heading"><span>02</span><div><h2>ألوان الهوية</h2><p>الألوان هنا تُستخدم في أزرار الموقع وروابطه وعناصره البارزة.</p></div></div><BrandColorsEditor primaryColor={primaryColor} secondaryColor={secondaryColor} /></section>
      <section><div className="settings-section-heading"><span>03</span><div><h2>التواصل والروابط</h2><p>وسائل التواصل التي يقدر العميل يوصل لك من خلالها.</p></div></div><div className="workspace-form-grid"><label>رقم الهاتف<input name="contact_phone" type="tel" maxLength={30} defaultValue={get(contact, "phone")} /></label><label>واتساب<input name="whatsapp" type="tel" maxLength={30} defaultValue={get(contact, "whatsapp")} /></label><label>البريد الإلكتروني<input name="contact_email" type="email" maxLength={254} defaultValue={get(contact, "email")} /></label><label>الموقع الإلكتروني<input name="website" type="url" maxLength={500} defaultValue={get(social, "website")} /></label><label>إنستجرام<input name="instagram" type="url" maxLength={500} defaultValue={get(social, "instagram")} /></label><label>فيسبوك<input name="facebook" type="url" maxLength={500} defaultValue={get(social, "facebook")} /></label></div></section>
      <section><div className="settings-section-heading"><span>04</span><div><h2>تهيئة محركات البحث</h2><p>عنوان ووصف مختصران لنتائج البحث.</p></div></div><div className="workspace-form-grid"><label>عنوان الصفحة<input name="seo_title" maxLength={120} defaultValue={get(seo, "title")} /></label><label className="workspace-form-wide">وصف الصفحة<textarea name="seo_description" rows={3} maxLength={320} defaultValue={get(seo, "description")} /></label></div></section>
      <button className="workspace-primary-link" type="submit">حفظ الإعدادات</button>
    </form>
    <form action={restoreCompanyBranding} className="brand-reset-form"><input type="hidden" name="tenant_id" value={tenant.id} /><button className="workspace-secondary-button" type="submit">استعادة ألوان سفاري الأصلية</button><span>الأزرق #155EEF والذهبي #A5824C</span></form>
  </section>;
}
