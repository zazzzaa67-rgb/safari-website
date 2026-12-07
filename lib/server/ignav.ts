import type { FlightLeg, FlightOption } from "@/lib/types/travel-search";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : undefined;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function parseLeg(value: unknown): FlightLeg | undefined {
  const leg = asRecord(value);
  if (!leg) return undefined;

  const segments = Array.isArray(leg.segments)
    ? leg.segments.flatMap((item) => {
        const segment = asRecord(item);
        if (!segment) return [];
        return [{
          departureAirport: asText(segment.departure_airport),
          departureTime: asText(segment.departure_time_local),
          arrivalAirport: asText(segment.arrival_airport),
          arrivalTime: asText(segment.arrival_time_local),
          flightNumber: asText(segment.flight_number) || undefined,
        }];
      })
    : [];

  return {
    carrier: asText(leg.carrier) || "شركة الطيران",
    durationMinutes: typeof leg.duration_minutes === "number" ? leg.duration_minutes : 0,
    segments,
  };
}

export function parseFlightOptions(payload: unknown): {
  results: FlightOption[];
  observedAt: string | null;
} {
  const root = asRecord(payload);
  const itineraries = Array.isArray(root?.itineraries) ? root.itineraries : [];

  const results = itineraries.flatMap((value) => {
    const itinerary = asRecord(value);
    const price = asRecord(itinerary?.price);
    const outbound = parseLeg(itinerary?.outbound);
    if (!itinerary || !price || !outbound || typeof price.amount !== "number") return [];

    return [{
      id: asText(itinerary.ignav_id),
      amount: price.amount,
      currency: asText(price.currency) || "USD",
      priceStatus: price.status === "verified" ? "verified" as const : "unverified" as const,
      outbound,
      inbound: parseLeg(itinerary.inbound),
      cabinClass: asText(itinerary.cabin_class),
    }];
  });

  return { results, observedAt: asText(root?.observed_at) || null };
}
