import "server-only";
import { headers } from "next/headers";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { travelImages } from "@/lib/data/images";
import { getServiceBySlug } from "@/lib/data/services";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { resolveTenantForHost } from "@/lib/server/tenant-resolution";
import { publicTenantContentTag, tenantHostResolutionTag } from "@/lib/server/cache-tags";
import type { Destination, RoomOccupancyPrice, Service, TravelPackage } from "@/lib/types";

function cachedTenantQuery<T>(tenantId: string, key: string, load: () => Promise<T>) {
  return unstable_cache(load, [`public-${key}`, tenantId], {
    revalidate: 120,
    tags: [publicTenantContentTag(tenantId)],
  })();
}

const resolveTenantCached = unstable_cache(
  async (host: string) => resolveTenantForHost(host),
  ["resolve-tenant-for-host"],
  { revalidate: 300, tags: [tenantHostResolutionTag] },
);

const currentTenant = cache(async () => {
  try {
    const requestHeaders = await headers();
    const tenant = await resolveTenantCached(requestHeaders.get("host") ?? "");
    if (!tenant && process.env.NODE_ENV !== "production") {
      console.info("[public-content] tenant resolution returned no tenant");
    }
    return tenant;
  } catch (error) {
    console.error("[public-content] tenant resolution failed", error instanceof Error ? error.message : "Unexpected error");
    return null;
  }
});

export const getPublicTenantProfile = cache(async () => {
  const tenant = await currentTenant();
  if (!tenant) return null;
  try {
    const data = await cachedTenantQuery(tenant.id, "settings", async () => {
      const supabase = createSupabaseAdminClient();
      const { data, error } = await supabase.from("tenant_settings").select("key, value")
        .eq("tenant_id", tenant.id).eq("is_public", true).in("key", ["branding", "contact", "social", "seo"]);
      if (error) throw error;
      return data ?? [];
    });
    const settings = new Map((data ?? []).map((row) => [row.key, row.value as Record<string, unknown>]));
    const branding = settings.get("branding") ?? {};
    const contact = settings.get("contact") ?? {};
    const social = settings.get("social") ?? {};
    const seo = settings.get("seo") ?? {};
    const text = (record: Record<string, unknown>, key: string) => typeof record[key] === "string" ? record[key] as string : "";
    return {
      ...tenant,
      logoUrl: text(branding, "logo_url"),
      primaryColor: text(branding, "primary_color"),
      secondaryColor: text(branding, "secondary_color"),
      email: text(contact, "email"),
      phone: text(contact, "phone"),
      whatsapp: text(contact, "whatsapp"),
      website: text(social, "website"),
      instagram: text(social, "instagram"),
      facebook: text(social, "facebook"),
      seoTitle: text(seo, "title"),
      seoDescription: text(seo, "description"),
    };
  } catch {
    return { ...tenant, logoUrl: "", primaryColor: "", secondaryColor: "", email: "", phone: "", whatsapp: "", website: "", instagram: "", facebook: "", seoTitle: "", seoDescription: "" };
  }
});

const packageTypeLabels: Record<string, string> = {
  hajj: "برنامج حج",
  umrah: "برنامج عمرة",
  domestic_trip: "رحلة داخلية",
  international_trip: "رحلة دولية",
  visa: "تأشيرة سفر",
};

export type PortfolioImage = { id: string; title: string; image_url: string; alt_text: string };

export async function getPublicPortfolioImages(): Promise<PortfolioImage[]> {
  const tenant = await currentTenant();
  if (!tenant) return [];
  try {
    return await cachedTenantQuery(tenant.id, "portfolio", async () => {
    const supabase = createSupabaseAdminClient();
    const [{ data: portfolio, error: portfolioError }, { data: programs, error: programsError }] = await Promise.all([
      supabase.from("portfolio_items")
        .select("id,title,image_url,alt_text").eq("tenant_id", tenant.id).eq("is_published", true)
        .order("sort_order", { ascending: true }).order("created_at", { ascending: false }).limit(16),
      supabase.from("travel_packages").select("id,title")
        .eq("tenant_id", tenant.id).eq("is_published", true).neq("package_type", "international_trip")
        .order("created_at", { ascending: false }).limit(8),
    ]);
      if (portfolioError) throw portfolioError;
      if (programsError) throw programsError;
    const ids = (programs ?? []).map((program) => program.id);
      const { data: photos, error: photosError } = ids.length
      ? await supabase.from("package_images").select("id,package_id,image_url,alt_text,sort_order")
        .eq("tenant_id", tenant.id).in("package_id", ids).order("sort_order", { ascending: true }).limit(16)
        : { data: [], error: null };
      if (photosError) throw photosError;
    const titles = new Map((programs ?? []).map((program) => [program.id, program.title]));
    const combined = [
      ...(portfolio ?? []),
      ...(photos ?? []).map((photo) => ({ ...photo, title: titles.get(photo.package_id) ?? "من رحلات سفاري" })),
    ];
    return combined.slice(0, 24).map((item) => ({ id: item.id, title: item.title, image_url: item.image_url, alt_text: item.alt_text ?? item.title }));
    });
  } catch { return []; }
}

function packageImageFallback(type: string) {
  if (type === "hajj" || type === "umrah") return travelImages.kaaba;
  if (type === "domestic_trip") return travelImages.egypt;
  return travelImages.travel;
}

function logPublicContentError(operation: string, tenantSlug: string, message: string) {
  console.error(`[public-content] ${operation} failed for ${tenantSlug}: ${message}`);
}

export async function getPublicPackages(packageTypes?: string[], limit = 12): Promise<TravelPackage[]> {
  const tenant = await currentTenant();
  if (!tenant) return [];
  try {
    return await cachedTenantQuery(tenant.id, `packages:${(packageTypes ?? []).join(",")}:${limit}`, async () => {
    const supabase = createSupabaseAdminClient();
    let query = supabase
      .from("travel_packages")
      .select("id, slug, package_type, section_id, title, summary, description, price_from, currency, duration_days, duration_nights, is_published, is_featured, sort_order, created_at, makkah_hotel_name, madinah_hotel_name, visa_country, visa_type, visa_processing_days, visa_requirements")
      .eq("tenant_id", tenant.id)
      .eq("is_published", true)
      .neq("package_type", "international_trip")
      .order("created_at", { ascending: false });
    if (packageTypes?.length) query = query.in("package_type", packageTypes);
    const { data: rows, error } = await query.limit(limit);
    if (error) {
      logPublicContentError("getPublicPackages", tenant.slug, error.message);
      throw error;
    }
    if (process.env.NODE_ENV !== "production" && !rows?.length) {
      const { data: tenantPackages, error: diagnosticError } = await supabase
        .from("travel_packages")
        .select("package_type, is_published")
        .eq("tenant_id", tenant.id);
      const typeCounts = (tenantPackages ?? []).reduce<Record<string, { total: number; published: number }>>((counts, row) => {
        const count = counts[row.package_type] ?? { total: 0, published: 0 };
        count.total += 1;
        if (row.is_published) count.published += 1;
        counts[row.package_type] = count;
        return counts;
      }, {});
      console.info("[public-content] no matching packages", {
        tenant: tenant.slug,
        requestedTypes: packageTypes ?? "all",
        typeCounts,
        diagnosticError: diagnosticError?.message,
      });
    }

    const packageIds = (rows ?? []).map((row) => row.id);
    const [{ data: images, error: imagesError }, { data: roomPrices, error: roomPricesError }, { data: sections, error: sectionsError }] = packageIds.length
      ? await Promise.all([
        supabase.from("package_images").select("package_id, image_url, alt_text, sort_order")
          .eq("tenant_id", tenant.id).in("package_id", packageIds).order("sort_order", { ascending: true }),
        supabase.from("package_room_prices").select("package_id, occupancy_type, price, currency")
          .eq("tenant_id", tenant.id).in("package_id", packageIds).order("price", { ascending: true }),
        supabase.from("package_sections").select("id,name").eq("tenant_id", tenant.id),
      ])
      : [{ data: [], error: null }, { data: [], error: null }, { data: [], error: null }];
    if (imagesError) throw imagesError;
    if (roomPricesError) throw roomPricesError;
    if (sectionsError) throw sectionsError;
    const sectionNames = new Map((sections ?? []).map((section) => [section.id, section.name]));
    const imageByPackage = new Map<string, string>();
    for (const image of images ?? []) {
      if (!imageByPackage.has(image.package_id)) imageByPackage.set(image.package_id, image.image_url);
    }
    const roomPricesByPackage = new Map<string, RoomOccupancyPrice[]>();
    for (const price of roomPrices ?? []) {
      roomPricesByPackage.set(price.package_id, [...(roomPricesByPackage.get(price.package_id) ?? []), {
        occupancy_type: price.occupancy_type as RoomOccupancyPrice["occupancy_type"],
        price: Number(price.price),
        currency: price.currency,
      }]);
    }

    return (rows ?? []).map((row) => {
      const packageRoomPrices = roomPricesByPackage.get(row.id) ?? [];
      const lowestRoomPrice = packageRoomPrices.length ? Math.min(...packageRoomPrices.map((item) => item.price)) : null;
      return {
        id: row.id,
        slug: row.slug,
        sectionId: row.section_id,
        sectionName: row.section_id ? sectionNames.get(row.section_id) ?? null : null,
        title: row.title,
        category: packageTypeLabels[row.package_type] ?? "برنامج سياحي",
        description: row.summary || row.description || "تواصل معنا لمعرفة تفاصيل البرنامج.",
        duration: row.duration_days ? `${row.duration_days} أيام` : "المدة حسب البرنامج",
        image: imageByPackage.get(row.id) || packageImageFallback(row.package_type),
        price: row.price_from === null ? lowestRoomPrice : Number(row.price_from),
        currency: row.currency,
        durationDays: row.duration_days,
        durationNights: row.duration_nights,
        featured: row.is_featured,
        makkahHotelName: row.makkah_hotel_name,
        madinahHotelName: row.madinah_hotel_name,
        roomPrices: packageRoomPrices,
        visaCountry: row.visa_country,
        visaType: row.visa_type,
        visaProcessingDays: row.visa_processing_days,
        visaRequirements: row.visa_requirements ?? [],
      } satisfies TravelPackage;
    });
    });
  } catch (error) {
    logPublicContentError("getPublicPackages", tenant.slug, error instanceof Error ? error.message : "Unexpected error");
    return [];
  }
}

export async function getPublicDestinations(): Promise<Destination[]> {
  const tenant = await currentTenant();
  if (!tenant) return [];
  try {
    return await cachedTenantQuery(tenant.id, "destinations", async () => {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("destinations")
      .select("slug, name, subtitle, hero_image_url, description, sort_order")
      .eq("tenant_id", tenant.id)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .limit(10);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      slug: row.slug,
      name: row.name,
      subtitle: row.subtitle || row.description,
      image: row.hero_image_url || travelImages.egypt,
    } satisfies Destination));
    });
  } catch {
    return [];
  }
}

export const getPublicService = cache(async (slug: string): Promise<Service | undefined> => {
  if (slug === "international-tourism") return undefined;
  const tenant = await currentTenant();
  if (!tenant) return getServiceBySlug(slug);
  try {
    const data = await cachedTenantQuery(tenant.id, `service:${slug}`, async () => {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("services")
      .select("slug, title, description, details, highlights, icon, image_url")
      .eq("tenant_id", tenant.id)
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    if (error) throw error;
    return data ?? null;
    });
    if (!data) return getServiceBySlug(slug);
    const fallback = getServiceBySlug(slug);
    return {
      slug: data.slug,
      title: data.title,
      description: data.description,
      details: data.details,
      highlights: data.highlights ?? [],
      icon: data.icon || fallback?.icon || "✦",
      image: data.image_url || fallback?.image || travelImages.travel,
    };
  } catch {
    return getServiceBySlug(slug);
  }
});

export async function getPublicPackageBySlug(slug: string) {
  const tenant = await currentTenant();
  if (!tenant) return null;
  try {
    return await cachedTenantQuery(tenant.id, `package-detail:${slug}`, async () => {
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("travel_packages")
      .select("id, tenant_id, slug, package_type, title, summary, description, price_from, currency, duration_days, duration_nights, included_items, excluded_items, makkah_hotel_name, madinah_hotel_name, visa_country, visa_type, visa_processing_days, visa_requirements")
      .eq("tenant_id", tenant.id)
      .eq("slug", slug)
      .eq("is_published", true)
      .neq("package_type", "international_trip")
      .maybeSingle();
    if (error) {
      logPublicContentError("getPublicPackageBySlug", tenant.slug, error.message);
      return null;
    }
    if (!data) {
      logPublicContentError("getPublicPackageBySlug", tenant.slug, `No published package matches slug "${slug}"`);
      return null;
    }
    const [imagesResult, itineraryResult, roomPricesResult, departuresResult] = await Promise.all([
      supabase.from("package_images").select("image_url, alt_text, sort_order")
        .eq("tenant_id", tenant.id).eq("package_id", data.id).order("sort_order", { ascending: true }),
      supabase.from("package_itinerary_days").select("day_number, title, description")
        .eq("tenant_id", tenant.id).eq("package_id", data.id).order("day_number", { ascending: true }),
      supabase.from("package_room_prices").select("occupancy_type, price, currency")
        .eq("tenant_id", tenant.id).eq("package_id", data.id).order("price", { ascending: true }),
      supabase.from("package_departures").select("departure_date, return_date, price, currency, seats_available, is_open, notes")
        .eq("tenant_id", tenant.id).eq("package_id", data.id).order("departure_date", { ascending: true }),
    ]);
    const { data: images, error: imagesError } = imagesResult;
    const { data: itinerary, error: itineraryError } = itineraryResult;
    const { data: roomPrices, error: roomPricesError } = roomPricesResult;
    const { data: departures, error: departuresError } = departuresResult;
    if (imagesError) logPublicContentError("getPublicPackageBySlug images", tenant.slug, imagesError.message);
    if (itineraryError) logPublicContentError("getPublicPackageBySlug itinerary", tenant.slug, itineraryError.message);
    if (roomPricesError) logPublicContentError("getPublicPackageBySlug room prices", tenant.slug, roomPricesError.message);
    if (departuresError) logPublicContentError("getPublicPackageBySlug departures", tenant.slug, departuresError.message);
    return {
      ...data,
      package_images: imagesError ? [] : images ?? [],
      package_itinerary_days: itineraryError ? [] : itinerary ?? [],
      package_departures: departuresError ? [] : departures ?? [],
      package_room_prices: (roomPricesError ? [] : roomPrices ?? []).map((price) => ({
        ...price,
        price: Number(price.price),
        occupancy_type: price.occupancy_type as RoomOccupancyPrice["occupancy_type"],
      })),
      image: images?.[0]?.image_url
        || packageImageFallback(data.package_type),
      category: packageTypeLabels[data.package_type] ?? "برنامج سياحي",
    };
    });
  } catch (error) {
    const tenant = await currentTenant();
    if (tenant) logPublicContentError("getPublicPackageBySlug", tenant.slug, error instanceof Error ? error.message : "Unexpected error");
    return null;
  }
}
