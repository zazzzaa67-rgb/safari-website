import { FilterableServicePrograms } from "@/components/sections/FilterableServicePrograms";
import { SectionHeading } from "@/components/ui/SectionHeading";
import type { TravelPackage } from "@/lib/types";

export function ServiceProgramsSection({ title, packages }: { title: string; packages: TravelPackage[] }) {
  return <section className="section service-programs-section" aria-labelledby="service-programs-title">
    <div className="container">
      <SectionHeading
        eyebrow={`برامج ${title}`}
        title={`اختار برنامج ${title} المناسب لك`}
        description="تصفح البرامج المنشورة، وشاهد الصور والتفاصيل والسعر والمدة قبل إرسال استفسارك."
      />
      {packages.length
        ? <FilterableServicePrograms packages={packages} />
        : <p className="public-empty-state">لا توجد برامج منشورة للخدمة حاليًا. تواصل معنا وسنساعدك في معرفة الخيارات المتاحة.</p>}
    </div>
  </section>;
}
