import type { HotelOption } from "@/lib/types/travel-search";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : undefined;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function safeUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const url = new URL(value);
    const supportedHosts = ["booking.com", "google.com", "airbnb.com", "vrbo.com", "expedia.com", "hotels.com"];
    const isSupported = supportedHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
    return url.protocol === "https:" && isSupported ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function parseHotelResults(value: unknown): HotelOption[] {
  const root = asRecord(value);
  const data = root?.data;
  const dataRecord = asRecord(data);
  const resultRecord = asRecord(dataRecord?.result);
  const hotelList = Array.isArray(data)
    ? data
    : Array.isArray(dataRecord?.result)
      ? dataRecord.result
      : Array.isArray(resultRecord?.data)
        ? resultRecord.data
        : [];

  return hotelList.flatMap((item, index) => {
    const hotel = asRecord(item);
    if (!hotel || !asText(hotel.name)) return [];

    const location = asRecord(hotel.location);
    const price = asRecord(hotel.price);

    return [{
      id: asText(hotel.id) || `${asText(hotel.platform)}-${index}`,
      name: asText(hotel.name),
      platform: asText(hotel.platform) || "منصة الحجز",
      url: safeUrl(hotel.url),
      propertyType: asText(hotel.propertyType) || undefined,
      city: asText(location?.city) || undefined,
      country: asText(location?.country) || undefined,
      starRating: asNumber(hotel.starRating),
      guestRating: asNumber(hotel.guestRating),
      ratingScale: asNumber(hotel.ratingScale),
      nightlyPrice: asNumber(price?.nightlyPrice),
      totalPrice: asNumber(price?.totalPrice),
      currency: asText(price?.currency) || undefined,
      nights: asNumber(price?.nights),
    }];
  });
}

export function readRecord(value: unknown): JsonRecord | undefined {
  return asRecord(value);
}
