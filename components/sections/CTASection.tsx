import Link from "next/link";

export function CTASection() {
  return (
    <section className="section" id="contact">
      <div className="container">
        <div className="cta">
          <div>
            <h2>جاهز تخطط لرحلتك القادمة؟</h2>
            <p>اختر الخدمة المناسبة، واستكشف التفاصيل وخطوات الاستفسار.</p>
          </div>
          <Link className="btn btn-light" href="/#services">
            استكشف خدماتنا <span aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
