/* eslint-disable @next/next/no-img-element -- tenant image domains vary by customer. */
import type { PortfolioImage } from "@/lib/server/public-content";

export function MovingTravelGallery({ images }: { images: PortfolioImage[] }) {
  if (!images.length) return null;
  return <section className="travel-marquee-section" aria-label="صور من رحلات سفاري">
    <div className="container travel-marquee-heading"><span className="eyebrow">من رحلاتنا</span><h2>لحظات وتجارب من أرض الواقع</h2></div>
    <div className="travel-marquee" aria-label="معرض صور متحرك">
      <div className="travel-marquee-track">
        {[0, 1].map((copy) => <div className="travel-marquee-group" key={copy} aria-hidden={copy === 1}>
          {images.map((item, index) => <figure className="travel-marquee-card" key={`${copy}-${item.id}-${index}`}>
            <img src={item.image_url} alt={copy ? "" : item.alt_text || item.title} loading="lazy" />
            {item.title && <figcaption>{item.title}</figcaption>}
          </figure>)}
        </div>)}
      </div>
    </div>
  </section>;
}
