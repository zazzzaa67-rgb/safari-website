import { requireActiveMembership } from "@/lib/server/admin-context";
import { updateInquiryStatus } from "@/app/admin/actions/inquiries";

export const dynamic = "force-dynamic";
export const metadata = { title: "استفسارات العملاء | إدارة سفاري" };

const statusLabels: Record<string, string> = {
  new: "جديد",
  in_progress: "قيد المتابعة",
  replied: "تم الرد",
  closed: "مغلق",
};

export default async function InquiriesPage() {
  const { supabase, membership, tenant } = await requireActiveMembership();
  if (!membership || !tenant) return <section className="workspace-page"><div className="workspace-empty"><h1>لا توجد عضوية للشركة</h1><p>يجب تعيين الحساب كعضو نشط في الشركة قبل عرض بياناتها.</p></div></section>;
  if (!["owner", "admin", "staff"].includes(membership.role)) return <section className="workspace-page"><div className="workspace-empty"><h1>هذه الصفحة للمالك والمدير وفريق خدمة العملاء</h1><p>دورك الحالي لا يتيح الاطلاع على بيانات استفسارات العملاء.</p></div></section>;

  const { data: inquiries, error } = await supabase.from("inquiries")
    .select("id, name, phone, email, service_slug, package_id, requested_destination, travel_date, traveler_count, message, status, created_at")
    .eq("tenant_id", tenant.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const packageIds = [...new Set((inquiries ?? []).flatMap((item) => item.package_id ? [item.package_id] : []))];
  const { data: programs } = packageIds.length
    ? await supabase.from("travel_packages").select("id,title,slug,package_type").eq("tenant_id", tenant.id).in("id", packageIds)
    : { data: [] };
  const programById = new Map((programs ?? []).map((program) => [program.id, program]));

  return <section className="workspace-page">
    <div className="workspace-page-heading"><div><span className="workspace-overline">صوت عملائك</span><h1>استفسارات العملاء</h1><p>تابع كل استفسار، حدّث حالته، وتواصل مباشرة مع العميل.</p></div><span className="inquiry-count-badge">{new Intl.NumberFormat("ar-EG").format(inquiries?.length ?? 0)} استفسار</span></div>
    {error ? <div className="workspace-inline-notice" role="alert">تعذر تحميل الاستفسارات. تأكد من تطبيق Migration وسياسات RLS.</div>
      : !inquiries?.length ? <div className="workspace-empty"><span>✉</span><h2>لسه مفيش استفسارات</h2><p>أي استفسار جديد من الموقع هيظهر هنا لمتابعته.</p></div>
        : <div className="inquiries-list">{inquiries.map((inquiry) => {
          const phone = inquiry.phone.replace(/\D/g, "");
          const created = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" }).format(new Date(inquiry.created_at));
          return <article className="inquiry-card" key={inquiry.id}>
            <div className="inquiry-card-heading"><div><span className={`inquiry-status-dot status-${inquiry.status}`} />{statusLabels[inquiry.status] ?? inquiry.status}<time>{created}</time></div><h2>{inquiry.name}</h2></div>
            <div className="inquiry-facts"><a href={`tel:${inquiry.phone}`}>☎ {inquiry.phone}</a>{inquiry.email && <a href={`mailto:${inquiry.email}`}>✉ {inquiry.email}</a>}{inquiry.service_slug && <span>الخدمة: {inquiry.service_slug}</span>}{inquiry.package_id && <strong className="inquiry-program-label">البرنامج المطلوب: {programById.get(inquiry.package_id)?.title ?? "برنامج غير متاح"}</strong>}</div>
            <div className="inquiry-request-details">{inquiry.requested_destination && <span>الوجهة: <strong>{inquiry.requested_destination}</strong></span>}{inquiry.travel_date && <span>تاريخ السفر: <strong>{new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(new Date(`${inquiry.travel_date}T00:00:00`))}</strong></span>}{inquiry.traveler_count && <span>المسافرون: <strong>{new Intl.NumberFormat("ar-EG").format(inquiry.traveler_count)}</strong></span>}</div>
            {inquiry.message && <p className="inquiry-message-content">{inquiry.message}</p>}
            <div className="inquiry-card-actions"><a className="inquiry-whatsapp" href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer">تواصل عبر واتساب ↗</a>
              <form action={updateInquiryStatus} className="inquiry-status-form"><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="inquiry_id" value={inquiry.id} /><label htmlFor={`status-${inquiry.id}`}>الحالة</label><select id={`status-${inquiry.id}`} name="status" defaultValue={inquiry.status}>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><button type="submit">حفظ</button></form>
            </div>
          </article>;
        })}</div>}
  </section>;
}
