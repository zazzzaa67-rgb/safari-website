import Link from "next/link";
import type { TravelPackage } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function LivePackageGrid({ packages }: { packages: TravelPackage[] }) {
  const occupancyLabels = { double: "ثنائي", triple: "ثلاثي", quadruple: "رباعي" } as const;
  return <div className="grid package-grid live-package-grid">
    {packages.map((item) => {
      const detailsHref = item.slug ? `/programs/${item.slug}` : "/services/travel-packages";
      return <Card className="package live-package gap-0 py-0" key={item.id ?? item.title}>
        <Link className="live-package-image" href={detailsHref} aria-label={`تفاصيل ${item.title}`} style={{ backgroundImage: `linear-gradient(0deg,#071b3a55,transparent 45%),url("${item.image}")` }} />
        <div className="package-body">
          <Badge variant="secondary" className="tag live-package-tag">{item.category}</Badge>
          <h3><Link href={detailsHref}>{item.title}</Link></h3>
          <p>{item.description}</p>
          {(item.makkahHotelName || item.madinahHotelName) && <div className="package-hotels-summary">
            {item.makkahHotelName && <span>مكة: <strong>{item.makkahHotelName}</strong></span>}
            {item.madinahHotelName && <span>المدينة: <strong>{item.madinahHotelName}</strong></span>}
          </div>}
          {item.roomPrices?.length ? <div className="package-room-prices-summary">{item.roomPrices.map((room) => <span key={room.occupancy_type}>
            {occupancyLabels[room.occupancy_type]} · {new Intl.NumberFormat("ar-EG", { style: "currency", currency: room.currency, maximumFractionDigits: 0 }).format(room.price)}
          </span>)}</div> : null}
          <div className="package-meta"><span>{item.duration}</span><Link href={detailsHref}>تفاصيل البرنامج ←</Link></div>
          {item.price !== undefined && item.price !== null && <p className="package-price">يبدأ من <strong>{new Intl.NumberFormat("ar-EG", { style: "currency", currency: item.currency || "EGP", maximumFractionDigits: 0 }).format(item.price)}</strong></p>}
        </div>
      </Card>;
    })}
  </div>;
}
