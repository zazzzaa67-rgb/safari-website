import Link from "next/link";
import { navigation } from "@/lib/data/navigation";
import { getPublicTenantProfile } from "@/lib/server/public-content";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export async function Navbar() {
  const tenant = await getPublicTenantProfile();
  return (
    <header>
      <div className="container nav">
        <Link className="brand" href="/#home" aria-label="سفاري، الرئيسية">
          <span className={`brand-mark ${tenant?.logoUrl ? "brand-mark-logo" : ""}`} style={tenant?.logoUrl ? { backgroundImage: `url("${tenant.logoUrl}")` } : undefined} aria-label={tenant?.logoUrl ? tenant.name : undefined}>{tenant?.logoUrl ? null : "س"}</span>
          <span className="brand-name">
            {tenant?.name ?? "سفاري"}
            <small className="brand-tagline">رحلتك تبدأ بثقة</small>
          </span>
        </Link>

        <nav className="nav-links" aria-label="التنقل الرئيسي">
          {navigation.map((item) => (
            <Link key={item.label} href={item.href}>{item.label}</Link>
          ))}
        </nav>

        <Button asChild className="btn btn-primary nav-cta" size="lg">
          <Link href="/#services">استكشف الخدمات <ArrowLeft aria-hidden="true" /></Link>
        </Button>
        <Link className="nav-login" href="/login">دخول الشركات</Link>

        <details className="mobile-menu">
          <summary aria-label="فتح قائمة التنقل">القائمة</summary>
          <nav aria-label="التنقل على الهاتف">
            {navigation.map((item) => (
              <Link key={item.label} href={item.href}>{item.label}</Link>
            ))}
            <Link href="/login">دخول الشركات</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}
