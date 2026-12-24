import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Layers2, Plane, Send, ShieldCheck, Sparkles } from "lucide-react";
import { travelImages } from "@/lib/data/images";

const benefits = [
  { Icon: Layers2, title: "اهتمام بالتفاصيل", text: "نستمع إلى احتياجاتك ونساعدك على ترتيب الخيارات المناسبة." },
  { Icon: Sparkles, title: "خيارات متعددة", text: "مجموعة خدمات ووجهات لتخطيط رحلة تناسب تطلعاتك." },
  { Icon: Send, title: "تواصل واضح", text: "نوضح لك خطوات الاستفسار وما يحتاج إلى تأكيد قبل الحجز." },
  { Icon: ShieldCheck, title: "مرونة في التخطيط", text: "شاركنا تفضيلاتك لنناقش معك خيارات الرحلة المتاحة." },
];

export function WhyChooseUsSection() {
  return (
    <section className="section benefits-section why-section" id="about">
      <div className="container">
        <div className="why-intro">
          <div className="why-visual" aria-hidden="true">
            <div className="why-globe"><span /><i /><b /></div>
            <div className="why-photo"><Image src={travelImages.airplane} alt="" fill sizes="(max-width: 680px) 90vw, 42vw" /></div>
            <span className="why-flight-path" />
            <span className="why-plane"><Plane fill="currentColor" /></span>
            <span className="why-luggage"><span /><i /><b /></span>
            <span className="why-map"><span /><i /><b /></span>
            <span className="why-passport"><span /><i /></span>
            <span className="why-pin"><span /></span>
            <span className="why-cloud why-cloud-one" /><span className="why-cloud why-cloud-two" />
          </div>
          <div className="why-copy">
            <span className="why-eyebrow"><Plane aria-hidden="true" /> لماذا سفاري؟</span>
            <h2>تخطيط مريح يبدأ بفهم <span>احتياجاتك</span></h2>
            <p>ركّز على تجربة واضحة ومساعدة عملية من أول استفسار وحتى إجراءات الحجز.</p>
            <Link className="why-cta" href="/#services">ابدأ التخطيط لرحلتك <span><ArrowRight aria-hidden="true" /></span></Link>
          </div>
        </div>
        <div className="grid benefits-grid">
          {benefits.map(({ Icon, title, text }, index) => (
            <article className={`benefit why-benefit why-benefit-${index + 1} reveal-on-scroll`} key={title}>
              <span className="why-benefit-number">0{index + 1}</span>
              <span className="why-icon"><Icon aria-hidden="true" /></span>
              <h3>{title}</h3><p>{text}</p>
              <Link href="/#steps" className="why-more">معرفة المزيد <ArrowRight aria-hidden="true" /></Link>
              <span className="why-wave" aria-hidden="true" />
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
