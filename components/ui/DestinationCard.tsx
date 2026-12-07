import Image from "next/image";
import type { Destination } from "@/lib/types";

export function DestinationCard({ destination }: { destination: Destination }) {
  return (
    <article className="destination reveal-on-scroll">
      <Image src={destination.image} alt={destination.name} fill sizes="(max-width: 640px) 50vw, 20vw" />
      <div className="destination-shade" />
      <div className="destination-copy">
        <span>اكتشف الوجهة</span>
        <h3>{destination.name}</h3>
        <p>{destination.subtitle}</p>
      </div>
    </article>
  );
}
