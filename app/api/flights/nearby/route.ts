type JsonRecord = Record<string, unknown>;

type NearbyFare = {
  origin: string;
  destination: string;
  departureDate: string;
  amount: number;
  currency: string;
  priceStatus: "verified" | "unverified";
};

const routes = [
  { origin: "CAI", destination: "JED" },
  { origin: "CAI", destination: "MED" },
  { origin: "CAI", destination: "RUH" },
  { origin: "HBE", destination: "JED" },
  { origin: "HBE", destination: "MED" },
  { origin: "HBE", destination: "RUH" },
] as const;

function asRecord(value: unknown): JsonRecord | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : undefined;
}

function cairoDateOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function GET() {
  const apiKey = process.env.IGNAV_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "خدمة أسعار الطيران غير مهيأة حالياً." }, { status: 503 });
  }

  const start = cairoDateOffset(0);
  const end = cairoDateOffset(13);

  try {
    const responses = await Promise.all(routes.map(async ({ origin, destination }) => {
      const upstream = await fetch("https://ignav.com/api/fares/cheapest-dates", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Api-Key": apiKey },
        body: JSON.stringify({
          origin,
          destination,
          departure_date_range: { start, end },
          adults: 1,
          cabin_class: "economy",
          market: "EG",
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      });

      if (!upstream.ok) return [] as NearbyFare[];

      const payload: unknown = await upstream.json();
      const root = asRecord(payload);
      const dates = Array.isArray(root?.dates) ? root.dates : [];
      return dates.flatMap((value): NearbyFare[] => {
        const entry = asRecord(value);
        const price = asRecord(entry?.price);
        if (
          entry?.status !== "priced"
          || typeof entry.departure_date !== "string"
          || typeof price?.amount !== "number"
          || typeof price.currency !== "string"
        ) return [];

        return [{
          origin,
          destination,
          departureDate: entry.departure_date,
          amount: price.amount,
          currency: price.currency,
          priceStatus: price.status === "verified" ? "verified" : "unverified",
        }];
      });
    }));

    const fares = responses
      .flatMap((routeFares) => routeFares.sort((left, right) => left.departureDate.localeCompare(right.departureDate)).slice(0, 2))
      .sort((left, right) => left.departureDate.localeCompare(right.departureDate) || left.amount - right.amount);

    return Response.json({ fares, observedAt: new Date().toISOString() }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "تعذر جلب أقرب أسعار الطيران حالياً." }, { status: 502 });
  }
}
