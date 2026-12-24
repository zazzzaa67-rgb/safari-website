import { CalendarCheck2, ChevronLeft, ClipboardCheck, Cloud, Compass, Globe2, MapPin, Plane, Send } from "lucide-react";
import { SectionHeading } from "@/components/ui/SectionHeading";

const steps = [
  { title: "اختر خدمتك", text: "حدد نوع الرحلة أو الخدمة التي تبحث عنها.", Icon: Compass },
  { title: "أرسل استفسارك", text: "شارك الوجهة والتفاصيل المبدئية.", Icon: Send },
  { title: "راجع التفاصيل", text: "تواصل مع الفريق لمراجعة الخيارات والتوفر.", Icon: ClipboardCheck },
  { title: "استكمل الحجز", text: "تتم إجراءات الحجز بعد تأكيد التفاصيل.", Icon: CalendarCheck2 },
];

export function BookingStepsSection() {
  return (
    <section className="section steps-section" id="steps">
      <div className="container">
        <div className="steps-intro">
          <div className="steps-art" aria-hidden="true">
            <div className="steps-art-orbit" />
            <div className="steps-art-globe"><Globe2 /></div>
            <div className="steps-art-pin"><MapPin fill="currentColor" /></div>
            <div className="steps-art-plane"><Plane fill="currentColor" /></div>
            <Cloud className="steps-cloud steps-cloud-one" fill="currentColor" />
            <Cloud className="steps-cloud steps-cloud-two" fill="currentColor" />
          </div>
          <SectionHeading eyebrow="خطوات بسيطة" title="من الفكرة إلى ترتيب الرحلة" description="مسار واضح يساعدك على معرفة ما يحدث في كل مرحلة." />
        </div>
        <div className="grid steps-grid">
          {steps.map(({ title, text, Icon }, index) => (
            <article className="step reveal-on-scroll" key={title}>
              <span className="step-icon"><Icon aria-hidden="true" /></span>
              <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
              <h3>{title}</h3>
              <p>{text}</p>
              <span className="step-accent" aria-hidden="true" />
              {index < steps.length - 1 && <span className="step-connector" aria-hidden="true"><ChevronLeft /></span>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
