import Image from "next/image";
import Link from "next/link";
import type { Service } from "@/lib/types";

export function ServiceCard({ service }: { service: Service }) {
  return (
    <Link className="service-card reveal-on-scroll" href={`/services/${service.slug}`}>
      <div className="service-image">
        <Image
          src={service.image}
          alt=""
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 900px) 33vw, 25vw"
        />
      </div>
      <div className="service-content">
        <span className="service-icon" aria-hidden="true">{service.icon}</span>
        <h3>{service.title}</h3>
        <p>{service.description}</p>
        <span className="service-link">
          اكتشف الخدمة <span aria-hidden="true">←</span>
        </span>
      </div>
    </Link>
  );
}
