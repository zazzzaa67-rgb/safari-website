"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

  return (
    <section className="service-search-wrap container" aria-label="ابحث عن خدمة سياحية">
      <form className="service-search" onSubmit={submit}>
        <div className="service-search-copy">
          <span className="service-search-eyebrow">ابدأ من هنا</span>
          <label id="service-search-label">عن أي خدمة تبحث؟</label>
        </div>
        <Select value={service} onValueChange={(value) => setService(value as keyof typeof serviceRoutes)}>
          <SelectTrigger id="service-search-select" className="service-search-select" aria-labelledby="service-search-label">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value="umrah">رحلات العمرة</SelectItem>
            <SelectItem value="hajj">برامج الحج</SelectItem>
            <SelectItem value="domestic">الرحلات الداخلية</SelectItem>
            <SelectItem value="flights">الطيران</SelectItem>
            <SelectItem value="hotels">الفنادق</SelectItem>
            <SelectItem value="visas">التأشيرات</SelectItem>
          </SelectContent>
        </Select>
        <Button className="btn btn-primary service-search-submit" size="lg" type="submit">
          <Search aria-hidden="true" /> اعرض الخيارات <ArrowLeft aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
