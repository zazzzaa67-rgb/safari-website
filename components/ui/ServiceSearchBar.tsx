"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const serviceRoutes = {
  umrah: "/services/umrah",
  hajj: "/services/hajj",
  domestic: "/services/domestic-tourism",
  flights: "/services/flights",
  hotels: "/services/hotels",
  visas: "/services/visas",
} as const;

export function ServiceSearchBar() {
  const router = useRouter();
  const [service, setService] = useState<keyof typeof serviceRoutes>("umrah");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(serviceRoutes[service]);
  }
  return <section className="service-search-wrap container" aria-label="ابحث عن خدمة سياحية">
    <form className="service-search" onSubmit={submit}>
      <div><span className="service-search-eyebrow">ابدأ من هنا</span><label htmlFor="service-search-select">عن أي خدمة تبحث؟</label></div>
      <select id="service-search-select" value={service} onChange={(event) => setService(event.target.value as keyof typeof serviceRoutes)}>
        <option value="umrah">رحلات العمرة</option><option value="hajj">برامج الحج</option>
        <option value="domestic">الرحلات الداخلية</option><option value="flights">الطيران</option>
        <option value="hotels">الفنادق</option><option value="visas">التأشيرات</option>
      </select>
      <button className="btn btn-primary" type="submit">اعرض الخيارات <span aria-hidden="true">←</span></button>
    </form>
  </section>;
}
