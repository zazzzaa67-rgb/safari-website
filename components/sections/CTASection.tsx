import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CTASection() {
  return (
    <section className="section" id="contact">
      <div className="container">
        <div className="cta">
          <div>
            <h2>جاهز تخطط لرحلتك القادمة؟</h2>
            <p>اختر الخدمة المناسبة، واستكشف التفاصيل وخطوات الاستفسار.</p>
          </div>
          <Button asChild variant="secondary" size="lg" className="btn btn-light">
            <Link href="/#services">استكشف خدماتنا <ArrowLeft aria-hidden="true" /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
