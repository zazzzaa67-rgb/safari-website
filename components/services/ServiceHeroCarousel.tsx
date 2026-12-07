"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type HeroSlide = { src: string; alt: string };

export function ServiceHeroCarousel({ slides }: { slides: HeroSlide[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 3000);
    return () => window.clearInterval(interval);
  }, [slides.length]);

  return <div className="service-detail-slides" aria-hidden="true">
    {slides.map((slide, index) => <Image
      key={`${slide.src}-${index}`}
      src={slide.src}
      alt={slide.alt}
      fill
      priority={index === 0}
      sizes="100vw"
      className={`service-detail-photo${activeIndex === index ? " is-active" : ""}`}
    />)}
  </div>;
}
