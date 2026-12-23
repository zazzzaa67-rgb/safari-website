import Image from "next/image";
import { travelImages } from "@/lib/data/images";
import { ArrowLeft, Headset, Plane, Play, ShieldCheck } from "lucide-react";

export function HeroSection() {
  return (
    <section id="home" className="hero-section">
      <div className="hero">
        <Image
          src={travelImages.kaaba}
          alt="المسجد الحرام والكعبة المشرفة"
          fill
          priority
          sizes="100vw"
          className="hero-photo"
        />
        <div className="hero-overlay" aria-hidden="true" />
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker"><ShieldCheck aria-hidden="true" /> رحلتك للحج والعمرة بأمان</span>
            <h1><span className="hero-heading-first">رحلتك إلى</span><span className="hero-heading-emphasis">الطمأنينة</span><span className="hero-heading-last">تبدأ من هنا</span></h1>
            <p>نرافقك في التخطيط لرحلة تحمل المعنى والراحة، من رحلات الحج والعمرة إلى وجهاتك حول العالم.</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#services">
                اختر خدماتك <ArrowLeft aria-hidden="true" />
              </a>
              <a className="hero-text-link" href="#destinations">
                <Play aria-hidden="true" fill="currentColor" /> استكشف الوجهات
              </a>
            </div>
          </div>
        </div>
        <div className="hero-trust" aria-label="مزايا خدماتنا">
          <div><ShieldCheck aria-hidden="true" /><span>أمان وموثوقية</span></div>
          <i aria-hidden="true" />
          <div><Headset aria-hidden="true" /><span>دعم على مدار الساعة</span></div>
          <i aria-hidden="true" />
          <div><Plane aria-hidden="true" /><span>أفضل الأسعار</span></div>
        </div>
        <div className="hero-bottom-line" />
      </div>
    </section>
  );
}
