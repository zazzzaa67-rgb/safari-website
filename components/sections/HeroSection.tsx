import Image from "next/image";
import { travelImages } from "@/lib/data/images";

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
        <div className="hero-overlay" />
        <div className="hero-glow" />
        <div className="container hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker"><i /> رحلات الحج والعمرة والسفر</span>
            <h1>رحلتك إلى <span>الطمأنينة</span><br />تبدأ من هنا</h1>
            <p>نرافقك في التخطيط لرحلة تحمل المعنى والراحة، من رحلات الحج والعمرة إلى وجهاتك حول العالم.</p>
            <div className="hero-actions">
              <a className="btn btn-primary" href="#services">
                اختر خدمتك <span aria-hidden="true">←</span>
              </a>
              <a className="hero-text-link" href="#destinations">
                استكشف الوجهات <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="hero-note">
              <span className="hero-note-mark" aria-hidden="true">✦</span>
              <span>صفحة مستقلة لكل خدمة<br /><small>بالتفاصيل ونموذج الاستفسار</small></span>
            </div>
          </div>
        </div>
        <div className="hero-bottom-line" />
      </div>
    </section>
  );
}
