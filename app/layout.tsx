import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Alexandria, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { PageVisitTracker } from "@/components/analytics/PageVisitTracker";
import { getPublicTenantProfile } from "@/lib/server/public-content";
import { cn } from "@/lib/utils";

const arabic = IBM_Plex_Sans_Arabic({ variable: "--font-arabic", subsets: ["arabic"], weight: ["400", "500", "600", "700"] });
const display = Alexandria({ variable: "--font-display", subsets: ["arabic"], weight: ["400", "500", "600", "700"] });
export const metadata: Metadata = { title: "سفاري | رحلتك تبدأ بثقة", description: "اكتشف العالم مع سفاري. خدمات الحج والعمرة وحجوزات الفنادق والطيران والرحلات السياحية بترتيب يليق بك." };
function validColor(value: string | undefined, fallback: string) {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const tenant = await getPublicTenantProfile();
  const theme = {
    "--blue": validColor(tenant?.primaryColor, "#155eef"),
    "--electric": validColor(tenant?.primaryColor, "#087cff"),
    "--tenant-accent": validColor(tenant?.secondaryColor, "#a5824c"),
    "--cyan": validColor(tenant?.secondaryColor, "#a5824c"),
    "--sky": validColor(tenant?.secondaryColor, "#a5824c"),
  } as CSSProperties;
  return <html lang="ar" dir="rtl" className={cn(arabic.variable, display.variable)}><body style={theme}>{children}<PageVisitTracker /></body></html>;
}
