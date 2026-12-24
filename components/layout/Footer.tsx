import Link from "next/link";
import { AtSign, Camera, Grid2X2, Link2, Send } from "lucide-react";
import { getPublicTenantProfile } from "@/lib/server/public-content";

export async function Footer() {
  const tenant = await getPublicTenantProfile();
  const name = tenant?.name ?? "سفاري";
  const socials = [tenant?.instagram && { href: tenant.instagram, label: "إنستغرام", Icon: Camera }, tenant?.facebook && { href: tenant.facebook, label: "فيسبوك", Icon: AtSign }].filter((item): item is NonNullable<typeof item> => Boolean(item));
  return (
    <footer className="footer" id="footer"><div className="container"><div className="footer-grid">
      <div className="footer-brand-column"><Link className="brand" href="/#home"><span className="brand-mark">س</span><span>{name}</span></Link><p>تساعدك على تخطيط رحلتك بسهولة، وتواصل يهتم بتفاصيل رحلات الحج والعمرة.</p>{socials.length > 0 && <div className="footer-socials" aria-label="حسابات التواصل الاجتماعي">{socials.map(({ href, label, Icon }) => <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label}><Icon aria-hidden="true" /></a>)}</div>}</div>
      <div className="footer-column"><h3><Link2 aria-hidden="true" /> روابط سريعة</h3><div className="footer-links"><Link href="/#home">الرئيسية</Link><Link href="/#about">من نحن</Link><Link href="/#destinations">الوجهات</Link><Link href="/#contact">استفسارات السفر</Link></div></div>
      <div className="footer-column"><h3><Grid2X2 aria-hidden="true" /> خدماتنا</h3><div className="footer-links"><Link href="/services/hajj">الحج والعمرة</Link><Link href="/services/hotels">الفنادق والطيران</Link><Link href="/services/domestic-tourism">السياحة الداخلية</Link><Link href="/services/travel-packages">الباقات السياحية</Link></div></div>
      <div className="footer-column footer-follow"><h3><Send aria-hidden="true" /> تابعنا</h3><p>تابعنا لتصلك آخر أخبار الرحلات والعروض والخدمات.</p>{tenant?.website && <a className="footer-website" href={tenant.website} target="_blank" rel="noreferrer">زيارة موقعنا <Link2 aria-hidden="true" /></a>}</div>
    </div><div className="footer-bottom"><span>© {new Date().getFullYear()} {name}، جميع الحقوق محفوظة.</span><div><Link href="/#terms">الشروط والأحكام</Link><i /><Link href="/#privacy">سياسة الخصوصية</Link><i /><Link href="/#support">الدعم والمساعدة</Link></div></div></div></footer>
  );
}


