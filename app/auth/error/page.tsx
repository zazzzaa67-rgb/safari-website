import Link from "next/link";

export const metadata = { title: "تعذر تفعيل الرابط | سفاري" };

export default function AuthLinkErrorPage() {
  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card" aria-labelledby="auth-error-title">
        <Link className="auth-brand" href="/">سفاري <span>إدارة الشركة</span></Link>
        <p className="eyebrow">رابط التفعيل</p>
        <h1 id="auth-error-title">تعذر استخدام الرابط</h1>
        <p className="auth-intro">قد يكون الرابط منتهي الصلاحية أو سبق استخدامه. اطلب من مسؤول المنصة إعادة إرسال الدعوة إلى بريدك.</p>
        <Link className="btn btn-primary auth-submit auth-link-button" href="/login">الانتقال إلى تسجيل الدخول</Link>
        <Link className="auth-home" href="/">العودة إلى الموقع</Link>
      </section>
    </main>
  );
}
