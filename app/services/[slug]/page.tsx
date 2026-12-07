import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { FlightSearchForm } from "@/components/services/FlightSearchForm";
import { HotelSearchForm } from "@/components/services/HotelSearchForm";
import { ServiceHeroCarousel } from "@/components/services/ServiceHeroCarousel";
import { ServiceProgramsSection } from "@/components/sections/ServiceProgramsSection";
import { InquiryForm } from "@/components/ui/InquiryForm";
import { travelImages } from "@/lib/data/images";
import { getPublicPackages, getPublicService } from "@/lib/server/public-content";

type ServicePageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamic = "force-dynamic";

const packageTypesByService: Record<string, string[]> = {
  hajj: ["hajj"],
  umrah: ["umrah"],
  "domestic-tourism": ["domestic_trip"],
  visas: ["visa"],
  "travel-packages": ["hajj", "umrah", "domestic_trip", "visa"],
};

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getPublicService(slug);

  if (!service) return { title: "الخدمة غير موجودة | سفاري" };
  return { title: `${service.title} | سفاري`, description: service.description };
}

export default async function ServicePage({ params }: ServicePageProps) {
  const { slug } = await params;
  const service = await getPublicService(slug);
  if (!service) notFound();

  const isFlightService = service.slug === "flights";
  const isHotelService = service.slug === "hotels";
  const hasLiveSearch = isFlightService || isHotelService;
  const packageTypes = packageTypesByService[service.slug];
  const servicePackages = packageTypes ? await getPublicPackages(packageTypes) : [];
  const heroSlides = service.slug === "umrah"
    ? [{ src: service.image, alt: "أجواء رحلة العمرة" }, { src: travelImages.kaaba, alt: "مشهد من رحلة الحج" }]
    : service.slug === "hajj"
      ? [{ src: service.image, alt: "أجواء رحلة الحج" }, { src: travelImages.masjidNight, alt: "مشهد من رحلة العمرة" }]
      : [{ src: service.image, alt: "" }];

  return (
    <>
      <Navbar />
      <main>
        <section className="service-detail-hero">
          <ServiceHeroCarousel slides={heroSlides} />
          <div className="service-detail-overlay" />
          <div className="container service-detail-hero-content">
            <Link className="service-back-link" href="/#services">
              <span aria-hidden="true">→</span> كل الخدمات
            </Link>
            <span className="service-detail-kicker">خدمات سفاري</span>
            <h1>{service.title}</h1>
            <p>{service.details}</p>
            <a className="btn btn-primary" href={packageTypes ? "#service-programs" : "#service-inquiry"}>
              {hasLiveSearch ? "ابدأ البحث" : packageTypes ? "تصفح البرامج" : "استفسر عن الخدمة"}
              <span aria-hidden="true">←</span>
            </a>
          </div>
        </section>

        {packageTypes && <ServiceProgramsSection title={service.title} packages={servicePackages} />}

        {isFlightService ? <section className="section flight-service-section" id="service-inquiry">
          <div className="container">
            <article className="service-detail-copy flight-service-copy">
              <span className="eyebrow">رحلة أوضح من أول خطوة</span>
              <h2>خلّينا نرتب تفاصيل الطيران معك</h2>
              <p>{service.details}</p>
              <ul className="service-highlights">
                {service.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
              </ul>
              <p className="service-confirmation-note">الأسعار والتوفر استرشاديان حتى تأكيد التفاصيل من الجهة المقدمة للخدمة.</p>
            </article>
            <section className="service-inquiry-card flight-search-shell" aria-labelledby="service-inquiry-title">
              <span className="eyebrow">بحث مباشر</span>
              <h2 id="service-inquiry-title">ابحث عن رحلتك وسعرها</h2>
              <p>اختار تفاصيل السفر لعرض الأسعار، ثم اختر رحلة لو عايز استفسارك يوصل لفريق سفاري مرتبطًا بها.</p>
              <FlightSearchForm service={service} />
            </section>
          </div>
        </section> : <section className="section service-detail-section">
          <div className="container service-detail-layout">
            <article className="service-detail-copy reveal-on-scroll">
              <span className="eyebrow">رحلة أوضح من أول خطوة</span>
              <h2>خلّينا نرتب تفاصيل {service.title} معك</h2>
              <p>{service.details}</p>
              <ul className="service-highlights">
                {service.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}
              </ul>
              <p className="service-confirmation-note">
                الأسعار والتوفر استرشاديان حتى تأكيد التفاصيل من الجهة المقدمة للخدمة.
              </p>
            </article>

            <section className="service-inquiry-card" id="service-inquiry" aria-labelledby="service-inquiry-title">
              <span className="eyebrow">{hasLiveSearch ? "بحث مباشر" : "استفسار مبدئي"}</span>
              <h2 id="service-inquiry-title">
                {isFlightService ? "ابحث عن رحلتك وسعرها" : isHotelService ? "ابحث عن الفنادق وأسعارها" : "احكيلنا عن خطتك"}
              </h2>
              <p>
                {hasLiveSearch
                  ? "اختار تفاصيل رحلتك لعرض الخيارات والأسعار من المنصات المتاحة."
                  : "اكتب تفاصيل رحلتك وسيتابع فريق سفاري استفسارك."}
              </p>
              {isHotelService ? (
                <><HotelSearchForm /><div className="service-search-inquiry"><h3>تريد متابعة عرض فندق؟</h3><p>أرسل بياناتك إلى فريق سفاري ليتابع معك خيارات الإقامة.</p><InquiryForm service={service} /></div></>
              ) : (
                <InquiryForm service={service} />
              )}
            </section>
          </div>
        </section>}
      </main>
      <Footer />
    </>
  );
}
