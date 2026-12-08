import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/components/sections/HeroSection";
import { ServicesSection } from "@/components/sections/ServicesSection";
import { WhyChooseUsSection } from "@/components/sections/WhyChooseUsSection";
import { BookingStepsSection } from "@/components/sections/BookingStepsSection";
import { FAQSection } from "@/components/sections/FAQSection";
import { CTASection } from "@/components/sections/CTASection";
import { getPublicDestinations, getPublicPackages, getPublicPortfolioImages } from "@/lib/server/public-content";
import { LiveTravelSections } from "@/components/sections/LiveTravelSections";
import { getPublicTenantProfile } from "@/lib/server/public-content";
import { ServiceSearchBar } from "@/components/ui/ServiceSearchBar";
import { MovingTravelGallery } from "@/components/sections/MovingTravelGallery";

import { Suspense } from "react";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getPublicTenantProfile();
  return {
    title: tenant?.seoTitle || `${tenant?.name ?? "سفاري"} | رحلتك تبدأ بثقة`,
    description: tenant?.seoDescription || "اكتشف برامج الحج والعمرة والرحلات الداخلية مع سفاري.",
  };
}

async function HomeGallery() {
  const gallery = await getPublicPortfolioImages();
  return <MovingTravelGallery images={gallery} />;
}

async function HomeLiveTravel() {
  const [destinations, packages] = await Promise.all([getPublicDestinations(), getPublicPackages(undefined, 6)]);
  return <LiveTravelSections destinations={destinations} packages={packages} />;
}

function SectionLoadingPlaceholder() {
  return <div className="home-section-placeholder" aria-hidden="true"><span /><span /><span /></div>;
}

export default function Home() {
  return <><Navbar /><main><HeroSection /><ServiceSearchBar />
    <Suspense fallback={<SectionLoadingPlaceholder />}><HomeGallery /></Suspense>
    <ServicesSection />
    <Suspense fallback={<SectionLoadingPlaceholder />}><HomeLiveTravel /></Suspense>
    <WhyChooseUsSection /><BookingStepsSection /><FAQSection /><CTASection />
  </main><Footer /></>;
}
