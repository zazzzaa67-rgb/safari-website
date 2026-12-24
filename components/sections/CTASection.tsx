import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Sparkle } from "lucide-react";
import { travelImages } from "@/lib/data/images";

export function CTASection() {
  return (
    <section className="cta-section" id="contact">
      <div className="container">
        <div className="cta">
          <div className="cta-ornament" aria-hidden="true"><span className="cta-ornament-circle" /><span className="cta-ornament-pattern" /></div>
          <div className="cta-photo" aria-hidden="true"><Image src={travelImages.kaaba} alt="" fill sizes="(max-width: 700px) 100vw, 48vw" /></div>
          <div className="cta-copy"><Sparkle className="cta-sparkle" aria-hidden="true" /><h2>جاهز تخطط لرحلتك القادمة؟</h2><p>اختر الخدمة المناسبة، واستكشف التفاصيل وخطوات الاستفسار.</p></div>
          <Link className="cta-button" href="/#services"><span><ArrowLeft aria-hidden="true" /></span>استكشف خدماتنا</Link>
        </div>
      </div>
    </section>
  );
}


