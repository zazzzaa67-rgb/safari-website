/* eslint-disable @next/next/no-img-element -- tenant image domains vary by customer. */
import { requireActiveMembership } from "@/lib/server/admin-context";
import { addItineraryDay, addProgramDeparture, createProgram, createProgramSection, deleteProgramSection, deleteItineraryDay, deleteProgram, deleteProgramDeparture, deleteProgramPhoto, setProgramPublished, updateProgram } from "@/app/admin/actions/programs";
import { ProgramPhotoUpload } from "@/components/admin/ProgramPhotoUpload";
import { DeleteProgramButton } from "@/components/admin/DeleteProgramButton";
import { PortfolioItemUpload } from "@/components/admin/PortfolioItemUpload";
import { deletePortfolioItem, setPortfolioPublished } from "@/app/admin/actions/portfolio";

export const dynamic = "force-dynamic";
export const metadata = { title: "البرامج والرحلات | إدارة سفاري" };

const typeLabels: Record<string, string> = {
  hajj: "حج",
  umrah: "عمرة",
  domestic_trip: "رحلة داخلية",
  international_trip: "رحلة دولية",
  visa: "تأشيرة",
};

function errorLabel(code?: string) {
  const messages: Record<string, string> = {
    permission: "حسابك لا يملك صلاحية إدارة البرامج.",
    validation: "راجع البيانات المدخلة، خصوصًا السعر والمدة ونوع البرنامج.",
    save: "تعذر حفظ البرنامج. راجع الحقول وسياسات قاعدة البيانات.",
    linked: "البرنامج مرتبط باستفسارات سابقة؛ أوقف نشره بدل حذفه للحفاظ على سجل العملاء.",
    delete: "تعذر حذف البرنامج.",
    "photo-size": "اختر صورة حجمها أقل من 8 ميجابايت.",
    "photo-type": "الصيغ المدعومة: JPG وPNG وWebP وAVIF.",
    "photo-upload": "تعذر رفع الصورة. تأكد من تطبيق Migration الصور وصلاحياتك.",
    "photo-save": "لم تُحفظ بيانات الصورة؛ أعد المحاولة.",
    "photo-missing": "الصورة غير موجودة أو لم تعد متاحة.",
    "photo-delete": "تعذر حذف الصورة.",
    "program-missing": "البرنامج غير موجود في الشركة الحالية.",
    "room-prices-save": "تعذر حفظ أسعار التسكين. تأكد من تطبيق Migration الفنادق والأسعار.",
    "departure-validation": "راجع تاريخي المغادرة والعودة والسعر وعدد المقاعد.",
    "departure-save": "تعذر حفظ موعد الرحلة.",
    "departure-delete": "تعذر حذف موعد الرحلة.",
    "itinerary-validation": "أدخل رقم يوم صحيحًا وعنوانًا واضحًا.",
    "itinerary-save": "تعذر حفظ يوم البرنامج. قد يكون رقم اليوم مستخدمًا بالفعل.",
    "itinerary-delete": "تعذر حذف يوم البرنامج.",
  };
  return messages[code ?? ""];
}

type ProgramFormData = {
  title?: string;
  package_type?: string;
  price_from?: number | null;
  currency?: string;
  duration_days?: number | null;
  summary?: string;
  description?: string;
  included_items?: string[];
  excluded_items?: string[];
  makkah_hotel_name?: string;
  madinah_hotel_name?: string;
  room_prices?: Partial<Record<"double" | "triple" | "quadruple", number>>;
  visa_country?: string;
  visa_type?: string;
  visa_processing_days?: number | null;
  visa_requirements?: string[];
};

function ProgramFields({ program, sections = [] }: { program?: ProgramFormData & { section_id?: string | null }; sections?: { id: string; name: string; package_type: string }[] }) {
  return <>
    <div className="workspace-form-grid">
      <label>قسم البرنامج<select name="section_id" defaultValue={program?.section_id ?? ""}><option value="">بدون قسم</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.name} ({typeLabels[section.package_type]})</option>)}</select></label>
      <label>اسم البرنامج<input name="title" required minLength={3} maxLength={160} defaultValue={program?.title ?? ""} placeholder="مثال: عمرة رمضان" /></label>
      <label>نوع البرنامج<select name="package_type" defaultValue={program?.package_type ?? "umrah"}><option value="hajj">حج</option><option value="umrah">عمرة</option><option value="domestic_trip">رحلة داخلية</option><option value="visa">تأشيرة</option>{program?.package_type === "international_trip" && <option value="international_trip" disabled>رحلة دولية قديمة</option>}</select></label>
      <label>السعر يبدأ من<input name="price_from" type="number" min="0" step="0.01" defaultValue={program?.price_from ?? ""} placeholder="اتركه فارغًا لو السعر حسب الطلب" /></label>
      <label>العملة<select name="currency" defaultValue={program?.currency ?? "EGP"}><option value="EGP">جنيه مصري</option><option value="SAR">ريال سعودي</option><option value="AED">درهم إماراتي</option><option value="USD">دولار أمريكي</option><option value="EUR">يورو</option></select></label>
      <label>مدة البرنامج بالأيام<input name="duration_days" type="number" min="1" max="365" defaultValue={program?.duration_days ?? ""} placeholder="اختياري" /></label>
      <label className="workspace-form-wide">وصف مختصر<textarea name="summary" rows={2} maxLength={500} defaultValue={program?.summary ?? ""} placeholder="سطران يظهران في بطاقة البرنامج" /></label>
      <label className="workspace-form-wide">تفاصيل البرنامج<textarea name="description" rows={4} maxLength={5000} defaultValue={program?.description ?? ""} placeholder="اشرح للعميل التجربة والخدمات المتضمنة" /></label>
      <label>يشمل<textarea name="included_items" rows={4} maxLength={5000} defaultValue={program?.included_items?.join("\n") ?? ""} placeholder="كل نقطة في سطر" /></label>
      <label>غير شامل<textarea name="excluded_items" rows={4} maxLength={5000} defaultValue={program?.excluded_items?.join("\n") ?? ""} placeholder="كل نقطة في سطر" /></label>
      <div className="workspace-form-wide program-accommodation-fields">
        <h3>الفنادق وأسعار التسكين (السعر للفرد)</h3>
        <div className="workspace-form-grid">
          <label>اسم فندق مكة<input name="makkah_hotel_name" maxLength={180} defaultValue={program?.makkah_hotel_name ?? ""} placeholder="اختياري" /></label>
          <label>اسم فندق المدينة<input name="madinah_hotel_name" maxLength={180} defaultValue={program?.madinah_hotel_name ?? ""} placeholder="اختياري" /></label>
          <label>السعر للفرد — تسكين ثنائي<input name="room_price_double" type="number" min="0" max="1000000000" step="0.01" defaultValue={program?.room_prices?.double ?? ""} placeholder="اختياري" /></label>
          <label>السعر للفرد — تسكين ثلاثي<input name="room_price_triple" type="number" min="0" max="1000000000" step="0.01" defaultValue={program?.room_prices?.triple ?? ""} placeholder="اختياري" /></label>
          <label>السعر للفرد — تسكين رباعي<input name="room_price_quadruple" type="number" min="0" max="1000000000" step="0.01" defaultValue={program?.room_prices?.quadruple ?? ""} placeholder="اختياري" /></label>
        </div>
      </div>
    </div>
    <div className="workspace-form-wide program-accommodation-fields">
      <h3>تفاصيل التأشيرة</h3>
      <div className="workspace-form-grid">
        <label>الدولة<input name="visa_country" maxLength={120} defaultValue={program?.visa_country ?? ""} /></label>
        <label>نوع التأشيرة<input name="visa_type" maxLength={120} defaultValue={program?.visa_type ?? ""} /></label>
        <label>مدة الإجراء بالأيام<input name="visa_processing_days" type="number" min="1" max="365" defaultValue={program?.visa_processing_days ?? ""} /></label>
        <label className="workspace-form-wide">المتطلبات (كل متطلب في سطر)<textarea name="visa_requirements" rows={3} maxLength={5000} defaultValue={program?.visa_requirements?.join("\n") ?? ""} /></label>
      </div>
    </div>
  </>;
}

export default async function ProgramsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, membership, tenant } = await requireActiveMembership();
  const query = await searchParams;
  if (!membership || !tenant) return <section className="workspace-page"><div className="workspace-empty"><h1>لا توجد عضوية للشركة</h1><p>يلزم أن يكون الحساب عضوًا نشطًا في الشركة.</p></div></section>;
  const canEdit = ["owner", "admin", "editor"].includes(membership.role);
  const [{ data: programs, error }, { data: portfolioItems, error: portfolioError }, { data: sections, error: sectionsError }] = await Promise.all([
    supabase.from("travel_packages").select("id, slug, package_type, section_id, title, summary, description, price_from, currency, duration_days, duration_nights, included_items, excluded_items, is_published, is_featured, created_at, makkah_hotel_name, madinah_hotel_name, visa_country, visa_type, visa_processing_days, visa_requirements")
      .eq("tenant_id", tenant.id).order("created_at", { ascending: false }),
    supabase.from("portfolio_items").select("id,title,description,image_url,alt_text,is_published,created_at")
      .eq("tenant_id", tenant.id).order("sort_order").order("created_at", { ascending: false }),
    supabase.from("package_sections").select("id,name,package_type").eq("tenant_id", tenant.id).order("sort_order").order("name"),
  ]);
  const programIds = (programs ?? []).map((program) => program.id);
  const [photosResult, departuresResult, itineraryResult, roomPricesResult] = programIds.length
    ? await Promise.all([
      supabase.from("package_images").select("id, package_id, image_url, alt_text, sort_order")
        .eq("tenant_id", tenant.id).in("package_id", programIds).order("sort_order"),
      supabase.from("package_departures").select("id, package_id, departure_date, return_date, price, currency, seats_available, is_open, notes")
        .eq("tenant_id", tenant.id).in("package_id", programIds).order("departure_date"),
      supabase.from("package_itinerary_days").select("id, package_id, day_number, title, description")
        .eq("tenant_id", tenant.id).in("package_id", programIds).order("day_number"),
      supabase.from("package_room_prices").select("package_id, occupancy_type, price")
        .eq("tenant_id", tenant.id).in("package_id", programIds),
    ])
    : [
      { data: [], error: null }, { data: [], error: null },
      { data: [], error: null }, { data: [], error: null },
    ];
  const { data: photos, error: photoError } = photosResult;
  const { data: departures, error: departureError } = departuresResult;
  const { data: itinerary, error: itineraryError } = itineraryResult;
  const { data: roomPrices, error: roomPricesError } = roomPricesResult;
  const photosByProgram = new Map<string, typeof photos>();
  for (const photo of photos ?? []) photosByProgram.set(photo.package_id, [...(photosByProgram.get(photo.package_id) ?? []), photo]);
  const departuresByProgram = new Map<string, NonNullable<typeof departures>>();
  for (const departure of departures ?? []) departuresByProgram.set(departure.package_id, [...(departuresByProgram.get(departure.package_id) ?? []), departure]);
  const itineraryByProgram = new Map<string, NonNullable<typeof itinerary>>();
  for (const day of itinerary ?? []) itineraryByProgram.set(day.package_id, [...(itineraryByProgram.get(day.package_id) ?? []), day]);
  const roomPricesByProgram = new Map<string, Partial<Record<"double" | "triple" | "quadruple", number>>>();
  for (const price of roomPrices ?? []) {
    const occupancy = price.occupancy_type as "double" | "triple" | "quadruple";
    roomPricesByProgram.set(price.package_id, {
      ...roomPricesByProgram.get(price.package_id),
      [occupancy]: Number(price.price),
    });
  }
  const notice = errorLabel(typeof query.error === "string" ? query.error : undefined);
  return <section className="workspace-page">
    <div className="workspace-page-heading"><div><span className="workspace-overline">محتوى سفاري</span><h1>البرامج والرحلات</h1><p>أنشئ البرامج، حدّث تفاصيلها، وارفع الصور من مكتبة الشركة.</p></div><span className="inquiry-count-badge">{new Intl.NumberFormat("ar-EG").format(programs?.length ?? 0)} برنامج</span></div>
    {notice && <p className="workspace-form-alert" role="alert">{notice}</p>}
    {query.sectionCreated && <p className="workspace-form-success" role="status">تم إنشاء القسم.</p>}
    {query.sectionDeleted && <p className="workspace-form-success" role="status">تم حذف القسم وفصل البرامج المرتبطة به.</p>}
    {query.error === "section-validation" && <p className="workspace-form-alert" role="alert">أدخل اسمًا صحيحًا واختر نوع رحلة صالحًا.</p>}
    {query.error === "section-save" && <p className="workspace-form-alert" role="alert">تعذر حفظ القسم. قد يكون الاسم مستخدمًا لهذا النوع بالفعل.</p>}
    {query.error === "section-delete" && <p className="workspace-form-alert" role="alert">تعذر حذف القسم.</p>}
    {query.created && <p className="workspace-form-success" role="status">تم إنشاء البرنامج. يمكنك إضافة الصور ثم نشره.</p>}
    {query.updated && <p className="workspace-form-success" role="status">تم تحديث البرنامج.</p>}
    {query.deleted && <p className="workspace-form-success" role="status">تم حذف البرنامج.</p>}
    {query.photo && <p className="workspace-form-success" role="status">تم رفع الصورة وحفظها.</p>}
    {photoError && <p className="workspace-form-alert" role="alert">تعذر تحميل صور البرامج. تحقق من Migration التخزين.</p>}
    {(departureError || itineraryError) && <p className="workspace-form-alert" role="alert">تعذر تحميل مواعيد أو تفاصيل البرامج. تأكد من تطبيق Migration وقواعد RLS.</p>}
    {roomPricesError && <p className="workspace-form-alert" role="alert">تعذر تحميل أسعار التسكين. طبّق Migration الفنادق والأسعار ثم أعد تحميل الصفحة.</p>}

    {canEdit && <section className="workspace-panel program-section-manager"><h2>أقسام البرامج</h2><p>أنشئ أقسامًا لكل نوع رحلة، ثم اختر القسم داخل نموذج البرنامج.</p>
      {sectionsError && <p className="workspace-form-alert" role="alert">تعذر تحميل الأقسام. تحقق من تطبيق ترحيل أقسام البرامج.</p>}
      <form action={createProgramSection} className="workspace-data-form"><input type="hidden" name="tenant_id" value={tenant.id} /><div className="workspace-form-grid"><label>اسم القسم<input name="section_name" required minLength={1} maxLength={100} /></label><label>نوع الرحلة<select name="section_type" defaultValue="umrah"><option value="hajj">حج</option><option value="umrah">عمرة</option><option value="domestic_trip">رحلة داخلية</option><option value="visa">تأشيرة</option></select></label></div><button className="workspace-secondary-button" type="submit">إضافة قسم</button></form>
      {!!sections?.length && <div className="program-admin-list">{sections.map((section) => <div className="program-admin-row" key={section.id}><span>{section.name} · {typeLabels[section.package_type]} · {programs?.filter((p) => p.section_id === section.id).length ?? 0} برنامج</span><form action={deleteProgramSection}><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="section_id" value={section.id} /><button className="workspace-secondary-button" type="submit">حذف القسم</button></form></div>)}</div>}
    </section>}

    {canEdit && <details className="workspace-panel program-create-panel" open={!programs?.length}>
      <summary><span><strong>＋ إضافة برنامج جديد</strong><small>أضف الوصف والسعر والمدة، ثم أرفق الصور.</small></span><b>⌄</b></summary>
      <form action={createProgram} className="workspace-data-form"><input type="hidden" name="tenant_id" value={tenant.id} /><ProgramFields sections={sections ?? []} />
        <div className="workspace-form-checks"><label><input type="checkbox" name="is_published" /> نشر البرنامج على الموقع</label><label><input type="checkbox" name="is_featured" /> برنامج مميز</label></div>
        <button className="workspace-primary-link" type="submit">حفظ البرنامج</button>
      </form>
    </details>}

    {error ? <div className="workspace-inline-notice" role="alert">قاعدة البيانات غير جاهزة أو لا يمكن قراءة البرامج. تأكد من تطبيق Migration وتفعيل RLS.</div>
      : !programs?.length ? <div className="workspace-empty"><span>✦</span><h2>أضف أول برنامج لسفاري</h2><p>بعد الحفظ، ارفع صوره وحدد ما إذا كان جاهزًا للنشر.</p></div>
        : <div className="program-admin-list">{programs.map((program) => <article className="workspace-panel program-admin-card" key={program.id}>
          <div className="program-admin-heading"><div><span className="program-type-label">{typeLabels[program.package_type] ?? "برنامج"}</span><h2>{program.title}</h2><p>{program.summary || "لا يوجد وصف مختصر بعد."}</p></div><span className={`program-publish-badge ${program.is_published ? "is-published" : "is-draft"}`}>{program.is_published ? "منشور" : "مسودة"}</span></div>
          <div className="program-admin-meta"><span>{program.price_from === null ? "السعر حسب الطلب" : new Intl.NumberFormat("ar-EG", { style: "currency", currency: program.currency, maximumFractionDigits: 0 }).format(Number(program.price_from))}</span><span>{program.duration_days ? `${program.duration_days} أيام` : "المدة غير محددة"}</span><span>{new Intl.NumberFormat("ar-EG").format(photosByProgram.get(program.id)?.length ?? 0)} صور</span></div>
          {canEdit && <details className="program-edit-details"><summary>تعديل البرنامج والصور</summary>
            <form action={updateProgram} className="workspace-data-form"><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} /><ProgramFields sections={sections ?? []} program={{ ...program, room_prices: roomPricesByProgram.get(program.id) }} /><button className="workspace-secondary-button" type="submit">حفظ التعديلات</button></form>
            <form action={setProgramPublished} className="program-publish-form"><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} /><input type="hidden" name="is_published" value={program.is_published ? "false" : "true"} /><button className="workspace-secondary-button" type="submit">{program.is_published ? "إيقاف النشر" : "نشر البرنامج"}</button></form>
            <div className="program-photo-grid">{(photosByProgram.get(program.id) ?? []).map((photo) => <div className="program-photo-item" key={photo.id}><div role="img" aria-label={photo.alt_text || program.title} style={{ backgroundImage: `url("${photo.image_url}")` }} /><form action={deleteProgramPhoto}><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="photo_id" value={photo.id} /><button type="submit" aria-label="حذف الصورة">×</button></form></div>)}</div>
            <ProgramPhotoUpload tenantId={tenant.id} programId={program.id} />
            <section className="program-admin-subsection"><h3>مواعيد الرحلة</h3>
              {(departuresByProgram.get(program.id) ?? []).map((departure) => <div className="program-admin-row" key={departure.id}>
                <span>{departure.departure_date ?? "بدون تاريخ"}{departure.return_date ? ` — ${departure.return_date}` : ""} · {departure.price == null ? "السعر حسب الطلب" : new Intl.NumberFormat("ar-EG", { style: "currency", currency: departure.currency, maximumFractionDigits: 0 }).format(Number(departure.price))}{departure.seats_available == null ? "" : ` · ${departure.seats_available} مقعد`}{departure.is_open ? " · متاح" : " · مغلق"}</span>
                <form action={deleteProgramDeparture}><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} /><input type="hidden" name="departure_id" value={departure.id} /><button className="workspace-secondary-button" type="submit">حذف الموعد</button></form>
              </div>)}
              <form action={addProgramDeparture} className="workspace-data-form"><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} />
                <div className="workspace-form-grid"><label>المغادرة<input type="date" name="departure_date" required /></label><label>العودة<input type="date" name="return_date" /></label><label>السعر<input type="number" name="price" min="0" step="0.01" /></label><label>العملة<select name="currency" defaultValue={program.currency}><option value="EGP">جنيه مصري</option><option value="SAR">ريال سعودي</option><option value="AED">درهم إماراتي</option><option value="USD">دولار أمريكي</option><option value="EUR">يورو</option></select></label><label>المقاعد المتاحة<input type="number" name="seats_available" min="0" step="1" /></label><label className="workspace-form-wide">ملاحظات<input name="notes" maxLength={500} /></label></div>
                <div className="workspace-form-checks"><label><input type="checkbox" name="is_open" defaultChecked /> الموعد متاح للاستفسار</label></div><button className="workspace-secondary-button" type="submit">إضافة موعد</button>
              </form>
            </section>
            <section className="program-admin-subsection"><h3>برنامج الرحلة يومًا بيوم</h3>
              {(itineraryByProgram.get(program.id) ?? []).map((day) => <div className="program-admin-row" key={day.id}><span>اليوم {day.day_number}: {day.title}{day.description ? ` — ${day.description}` : ""}</span>
                <form action={deleteItineraryDay}><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} /><input type="hidden" name="day_id" value={day.id} /><button className="workspace-secondary-button" type="submit">حذف اليوم</button></form>
              </div>)}
              <form action={addItineraryDay} className="workspace-data-form"><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} /><div className="workspace-form-grid"><label>رقم اليوم<input type="number" name="day_number" required min="1" max="365" /></label><label>عنوان اليوم<input name="day_title" required minLength={2} maxLength={160} /></label><label className="workspace-form-wide">التفاصيل<textarea name="day_description" rows={3} maxLength={1500} /></label></div><button className="workspace-secondary-button" type="submit">إضافة يوم</button></form>
            </section>
            <form action={deleteProgram} className="program-delete-form"><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="program_id" value={program.id} /><DeleteProgramButton /></form>
          </details>}
          {program.is_published && <a className="program-preview-link" href={`/programs/${program.slug}`} target="_blank" rel="noreferrer">معاينة صفحة البرنامج ↗</a>}
        </article>)}</div>}
    <section className="workspace-panel portfolio-admin-section" id="company-portfolio">
      <div className="workspace-page-heading"><div><span className="workspace-overline">صور وتجارب حقيقية</span><h2>معرض أعمال الشركة</h2><p>الصور المنشورة تظهر في الشريط المتحرك على الصفحة الرئيسية.</p></div></div>
      {canEdit && <PortfolioItemUpload tenantId={tenant.id} />}
      {portfolioError ? <p className="workspace-form-alert">تعذر تحميل المعرض. تأكد من تطبيق Migration المعرض.</p>
        : <div className="portfolio-admin-grid">{(portfolioItems ?? []).map((item) => <article className="portfolio-admin-card" key={item.id}>
          <img src={item.image_url} alt={item.alt_text || item.title} loading="lazy" />
          <h3>{item.title || "صورة رحلة"}</h3>{item.description && <p>{item.description}</p>}
          <span className={`program-publish-badge ${item.is_published ? "is-published" : "is-draft"}`}>{item.is_published ? "معروضة" : "مسودة"}</span>
          {canEdit && <div className="portfolio-admin-actions">
            <form action={setPortfolioPublished}><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="item_id" value={item.id} /><input type="hidden" name="published" value={item.is_published ? "false" : "true"} /><button className="workspace-secondary-button">{item.is_published ? "إخفاء" : "نشر"}</button></form>
            <form action={deletePortfolioItem}><input type="hidden" name="tenant_id" value={tenant.id} /><input type="hidden" name="item_id" value={item.id} /><button className="workspace-secondary-button">حذف الصورة</button></form>
          </div>}
        </article>)}</div>}
    </section>
  </section>;
}
