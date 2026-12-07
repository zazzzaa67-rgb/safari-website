import Image from "next/image";
import Link from "next/link";
import type { TravelPackage } from "@/lib/types";

export function PackageCard({ item }: { item: TravelPackage }) {
  return (
    <article className="package reveal-on-scroll">
      <div className="package-img">
        <Image src={item.image} alt="" fill sizes="(max-width: 640px) 100vw, 33vw" />
        <span className="tag">{item.category}</span>
      </div>
      <div className="package-body">
        <h3>{item.title}</h3>
        <p>{item.description}</p>
        <div className="package-meta">
          <span>{item.duration}</span>
          <Link href="/services/travel-packages">
            استفسر عن الرحلة <span aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
