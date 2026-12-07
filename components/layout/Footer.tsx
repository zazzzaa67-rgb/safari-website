import Link from "next/link";

export function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Link className="brand" href="/#home">
              <span className="brand-mark">س</span>
              <span>سفاري</span>
            </Link>
            <p>نساعدك على تخطيط رحلتك بخيارات واضحة وتواصل يهتم بتفاصيلك.</p>
            <p>تواصل معنا: أضف بيانات التواصل الرسمية هنا.</p>
          </div>

          <div>
            <h3>روابط سريعة</h3>
            <div className="footer-links">
              <Link href="/#home">الرئيسية</Link>
              <Link href="/#about">من نحن</Link>
              <Link href="/#destinations">الوجهات</Link>
              <Link href="/#services">استفسارات السفر</Link>
            </div>
          </div>

          <div>
            <h3>خدماتنا</h3>
            <div className="footer-links">
              <Link href="/services/hajj">الحج والعمرة</Link>
              <Link href="/services/hotels">الفنادق والطيران</Link>
              <Link href="/services/domestic-tourism">السياحة الداخلية</Link>
              <Link href="/services/travel-packages">الباقات السياحية</Link>
            </div>
          </div>

          <div>
            <h3>تابعنا</h3>
            <p>أضف روابط حسابات التواصل الاجتماعي الرسمية.</p>
          </div>
        </div>
        <div className="copyright">© {new Date().getFullYear()} سفاري. جميع الحقوق محفوظة.</div>
      </div>
    </footer>
  );
}
