import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { InquiryForm } from "@/components/ui/InquiryForm";
import { getPublicPackageBySlug } from "@/lib/server/public-content";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await getPublicPackageBySlug(slug);
  return item
    ? { title: `${item.title} | سفاري`, description: item.summary || item.description }
    : { title: "البرنامج غير موجود | سفاري" };
}

export default async function ProgramPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const program = await getPublicPackageBySlug(slug);
  if (!program) notFound();
  const price = program.price_from === null
    ? null
    : new Intl.NumberFormat("ar-EG", { style: "currency", currency: program.currency || "EGP", maximumFractionDigits: 0 }).format(Number(program.price_from));
  const images = [...(program.package_images ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const days = [...(program.package_itinerary_days ?? [])].sort((a, b) => a.day_number - b.day_number);
  const occupancyLabels = { double: "تسكين ثنائي", triple: "تسكين ثلاثي", quadruple: "تسكين رباعي" } as const;
  const roomPrices = program.package_room_prices ?? [];
  const departures = program.package_departures ?? [];

  return <>
    <Navbar />
    <main className="program-detail-page">
      <section className="program-detail-hero">
        <div className="program-detail-photo" role="img" aria-label={program.title} style={{ backgroundImage: `linear-gradient(90deg,#06172bcc,#071b3a60),url("${program.image}")` }} />
        <div className="container program-detail-hero-content">
          <Link href="/#packages" className="program-back">← كل البرامج</Link>
          <span className="program-category">{program.category}</span>
          <h1>{program.title}</h1>
          <p>{program.summary || program.description}</p>
          <div className="program-quick-facts">
            {program.duration_days && <span>◷ {program.duration_days} أيام</span>}
            {program.duration_nights !== null && program.duration_nights !== undefined && <span>☾ {program.duration_nights} ليالٍ</span>}
            {price && <span>يبدأ من {price}</span>}
          </div>
        </div>
      </section>
      <section className="section">
        <div className="container program-detail-grid">
          <article className="program-detail-copy">
            <span className="eyebrow">عن البرنامج</span>
            <h2>رحلتك خطوة بخطوة</h2>
            <p>{program.description || program.summary}</p>
            {program.package_type === "visa" && <section className="program-itinerary visa-program-details">
              <h3>تفاصيل التأشيرة</h3>
              <div className="program-hotel-grid">
                {program.visa_country && <article><span>الدولة</span><strong>{program.visa_country}</strong></article>}
                {program.visa_type && <article><span>نوع التأشيرة</span><strong>{program.visa_type}</strong></article>}
                {program.visa_processing_days && <article><span>مدة الإجراء التقديرية</span><strong>{program.visa_processing_days} يوم</strong></article>}
              </div>
              {program.visa_requirements?.length > 0 && <><h4>المتطلبات</h4><ul>{program.visa_requirements.map((item: string) => <li key={item}>{item}</li>)}</ul></>}
            </section>}
            {(program.makkah_hotel_name || program.madinah_hotel_name || roomPrices.length > 0) && <section className="program-accommodation">
              <h3>الفنادق والأسعار حسب التسكين</h3>
              {(program.makkah_hotel_name || program.madinah_hotel_name) && <div className="program-hotel-grid">
                {program.makkah_hotel_name && <article><span>فندق مكة المكرمة</span><strong>{program.makkah_hotel_name}</strong></article>}
                {program.madinah_hotel_name && <article><span>فندق المدينة المنورة</span><strong>{program.madinah_hotel_name}</strong></article>}
              </div>}
              {roomPrices.length > 0 && <div className="program-room-price-grid">{roomPrices.map((room) => <article key={room.occupancy_type}>
                <span>{occupancyLabels[room.occupancy_type as keyof typeof occupancyLabels]}</span>
                <strong>{new Intl.NumberFormat("ar-EG", { style: "currency", currency: room.currency, maximumFractionDigits: 0 }).format(room.price)}</strong>
                <small>للفرد</small>
              </article>)}</div>}
            </section>}
            {images.length > 1 && <div className="program-gallery">{images.map((image) => <div key={image.image_url} role="img" aria-label={image.alt_text || program.title} style={{ backgroundImage: `url("${image.image_url}")` }} />)}</div>}
            {days.length > 0 && <section className="program-itinerary"><h3>تفاصيل الأيام</h3><ol>{days.map((day) => <li key={day.day_number}><strong>اليوم {day.day_number}: {day.title}</strong><p>{day.description}</p></li>)}</ol></section>}
            {departures.length > 0 && <section className="program-itinerary"><h3>مواعيد الرحلة والتوفر</h3><div className="program-departure-list">{departures.map((departure: { departure_date: string | null; return_date: string | null; price: number | null; currency: string; seats_available: number | null; is_open: boolean; notes: string | null }, index: number) => <article key={`${departure.departure_date}-${index}`}>
              <strong>{departure.departure_date ? new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(new Date(`${departure.departure_date}T00:00:00`)) : "موعد يحدد لاحقًا"}</strong>
              {departure.return_date && <span>العودة: {new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium" }).format(new Date(`${departure.return_date}T00:00:00`))}</span>}
              {departure.price !== null && <span>{new Intl.NumberFormat("ar-EG", { style: "currency", currency: departure.currency || "EGP", maximumFractionDigits: 0 }).format(Number(departure.price))}</span>}
              {departure.seats_available !== null && <span>المقاعد المتاحة: {departure.seats_available}</span>}
              <span>{departure.is_open ? "متاح للاستفسار" : "مغلق حاليًا"}</span>{departure.notes && <p>{departure.notes}</p>}
            </article>)}</div></section>}
            {(program.included_items?.length > 0 || program.excluded_items?.length > 0) && <div className="program-inclusions">
              {program.included_items?.length > 0 && <div><h3>يشمل البرنامج</h3><ul>{program.included_items.map((item: string) => <li key={item}>{item}</li>)}</ul></div>}
              {program.excluded_items?.length > 0 && <div><h3>غير شامل</h3><ul>{program.excluded_items.map((item: string) => <li key={item}>{item}</li>)}</ul></div>}
            </div>}
          </article>
          <aside className="program-inquiry-panel" id="inquiry">
            <span className="eyebrow">خطوة بسيطة لرحلتك</span>
            <h2>استفسر عن البرنامج</h2>
            <p>أرسل بياناتك وسنراجع معك الموعد والتوفر والسعر النهائي قبل أي تأكيد.</p>
            <InquiryForm service={{ slug: program.package_type === "visa" ? "visas" : program.package_type === "hajj" ? "hajj" : program.package_type === "umrah" ? "umrah" : "domestic-tourism", title: program.title }} packageId={program.id} />
          </aside>
        </div>
      </section>
    </main>
    <Footer />
  </>;
}
