import { destinations as examples } from "@/lib/data/destinations";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { LivePackageGrid } from "@/components/ui/LivePackageGrid";
import type { Destination, TravelPackage } from "@/lib/types";

export function LiveTravelSections({
  destinations,
  packages,
}: {
  destinations: Destination[];
  packages: TravelPackage[];
}) {
  const useSamples = process.env.NODE_ENV !== "production";
  const shownDestinations = destinations.length ? destinations : useSamples ? examples : [];

  return <>
    <section className="section soft" id="destinations">
      <div className="container">
        <SectionHeading eyebrow="وجهات ملهمة" title="اختار رحلتك الجاية" description="وجهات وبرامج منشورة من سفاري، وتفاصيل الأسعار والتوفر تتأكد قبل تأكيد رحلتك." />
        {shownDestinations.length ? <div className="grid destinations-grid">
          {shownDestinations.map((item) => <article className="destination live-destination" key={item.slug ?? item.name} style={{ backgroundImage: `linear-gradient(0deg,#071b3af2 0%,#071b3a75 35%,transparent 85%),url("${item.image}")` }}>
            <div className="destination-copy"><span>وجهة سفاري</span><h3>{item.name}</h3><p>{item.subtitle}</p></div>
          </article>)}
        </div> : <p className="public-empty-state">نعمل على إضافة وجهات جديدة قريبًا.</p>}
      </div>
    </section>
    <section className="section packages-section" id="packages">
      <div className="container">
        <SectionHeading eyebrow="وصل حديثًا" title="أحدث الرحلات" description="أحدث برامج الحج والعمرة والرحلات الداخلية والدولية المنشورة من فريق سفاري، مع تفاصيل كل برنامج وصوره." />
        {packages.length
          ? <LivePackageGrid packages={packages} />
          : <p className="public-empty-state">سنعلن هنا عن أحدث الرحلات فور نشرها من فريق سفاري.</p>}
      </div>
    </section>
  </>;
}
