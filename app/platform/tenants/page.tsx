import { createTenant, setTenantStatus, transferTenantOwnership } from "./actions";
import { requirePlatformAdmin } from "@/lib/server/platform-admin";

export default async function TenantsPage() {
  const { admin } = await requirePlatformAdmin();
  const { data: tenants, error } = await admin.from("tenants").select("id,name,slug,is_active,created_at,tenant_memberships(user_id,role,profiles(display_name))").order("created_at", { ascending: false });
  if (error) {
    console.error("[platform:tenants] Failed to load tenant list:", error);
    throw new Error("تعذر تحميل الشركات. تأكد من تطبيق Migration صلاحيات قراءة الشركات.");
  }
  return <section className="platform-content">
    <div className="platform-heading"><div><span className="platform-eyebrow">مساحات العملاء</span><h1>الشركات</h1><p>إنشاء شركات وربط أول مالك بحساب Auth مؤكد مسبقاً.</p></div></div>
    <form action={createTenant} className="platform-card platform-form">
      <h2>إضافة شركة</h2><p>لن يتم إنشاء كلمة مرور أو إرسال بريد تلقائياً. أنشئ حساب المستخدم وأكد بريده في Supabase Auth أولاً.</p>
      <div className="platform-form-grid"><label>اسم الشركة<input name="name" required minLength={2} maxLength={160} placeholder="مثال: شركة النور للسياحة" /></label><label>الرابط المختصر<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={80} dir="ltr" placeholder="alnoor-travel" /></label><label className="platform-span">بريد مالك الشركة المؤكد<input name="ownerEmail" type="email" required maxLength={254} dir="ltr" placeholder="owner@example.com" /></label></div>
      <button className="platform-primary" type="submit">إنشاء الشركة والمالك</button>
    </form>
    <div className="platform-tenant-list">{(tenants ?? []).map((tenant) => {
      const memberships = Array.isArray(tenant.tenant_memberships) ? tenant.tenant_memberships : [];
      const owner = memberships.find((m) => m.role === "owner");
      const profileRelation = owner?.profiles as { display_name: string | null } | { display_name: string | null }[] | null;
      const ownerProfile = Array.isArray(profileRelation) ? profileRelation[0] : profileRelation;
      return <article className="platform-card platform-tenant" key={tenant.id}>
        <div className="platform-tenant-title"><div><h2>{tenant.name}</h2><span dir="ltr">/{tenant.slug}</span></div><span className={`platform-status ${tenant.is_active ? "is-active" : "is-inactive"}`}>{tenant.is_active ? "نشطة" : "متوقفة"}</span></div>
        <p>المالك: {ownerProfile?.display_name || (owner ? "حساب مالك مرتبط" : "لا يوجد مالك")}</p>
        {tenant.slug === "safari-travel" && tenant.is_active ? <form action={transferTenantOwnership} className="platform-handoff">
          <h3>تسليم ملكية Safari</h3>
          <p>ادعُ العميل من Supabase واجعله يؤكد بريده أولًا. بعد التسليم يصبح مالك Safari، ويتحول المالك الحالي إلى مدير. صلاحية مسؤول المنصة لا تتغير.</p>
          <input type="hidden" name="tenantId" value={tenant.id} />
          <div className="platform-form-grid">
            <label className="platform-span">بريد العميل المؤكد<input name="ownerEmail" type="email" required maxLength={254} dir="ltr" placeholder="client@example.com" /></label>
            <label className="platform-span">للتأكيد اكتب «تسليم»<input name="confirmation" required minLength={5} maxLength={5} autoComplete="off" /></label>
          </div>
          <button className="platform-danger" type="submit">تسليم ملكية Safari</button>
        </form> : null}
        <form action={setTenantStatus}><input type="hidden" name="tenantId" value={tenant.id} /><input type="hidden" name="isActive" value={String(!tenant.is_active)} /><button className="platform-secondary" type="submit">{tenant.is_active ? "إيقاف الشركة" : "إعادة تفعيلها"}</button></form>
      </article>;
    })}</div>
  </section>;
}
