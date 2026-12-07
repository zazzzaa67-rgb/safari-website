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

import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const tenant = await getPublicTenantProfile();
  return {
    title: tenant?.seoTitle || `${tenant?.name ?? "سفاري"} | رحلتك تبدأ بثقة`,
    description: tenant?.seoDescription || "اكتشف برامج الحج والعمرة والرحلات الداخلية مع سفاري.",
  };
}

export default async function Home() {
  const [destinations, packages, gallery] = await Promise.all([getPublicDestinations(), getPublicPackages(undefined, 6), getPublicPortfolioImages()]);
  return <><Navbar /><main><HeroSection /><ServiceSearchBar /><MovingTravelGallery images={gallery} /><ServicesSection /><LiveTravelSections destinations={destinations} packages={packages} /><WhyChooseUsSection /><BookingStepsSection /><FAQSection /><CTASection /></main><Footer /></>;
}
