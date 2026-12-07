import { parseFlightOptions } from "@/lib/server/ignav";
import type { FlightTripType } from "@/lib/types/travel-search";

type SearchRequest = {
  origin?: unknown;
  destination?: unknown;
  departureDate?: unknown;
  returnDate?: unknown;
  tripType?: unknown;
  adults?: unknown;
  cabinClass?: unknown;
};

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export async function POST(request: Request) {
  const apiKey = process.env.IGNAV_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "خدمة أسعار الطيران غير مهيأة حالياً." }, { status: 503 });
  }

  let body: SearchRequest;
  try {
    const payload: unknown = await request.json();
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return Response.json({ error: "بيانات البحث غير مكتملة." }, { status: 400 });
    }
    body = payload as SearchRequest;
  } catch {
    return Response.json({ error: "بيانات البحث غير مكتملة." }, { status: 400 });
  }

  const origin = typeof body.origin === "string" ? body.origin.toUpperCase() : "";
  const destination = typeof body.destination === "string" ? body.destination.toUpperCase() : "";
  if (body.tripType !== "one-way" && body.tripType !== "round-trip") {
    return Response.json({ error: "اختار نوع الرحلة." }, { status: 400 });
  }
  const tripType: FlightTripType = body.tripType;
  const adults = Number(body.adults);
  const allowedCabins = ["economy", "premium_economy", "business", "first"];

  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
    return Response.json({ error: "اختار مطار مغادرة ووجهة مختلفين." }, { status: 400 });
  }
  if (typeof body.cabinClass !== "string" || !allowedCabins.includes(body.cabinClass)) {
    return Response.json({ error: "اختار درجة سفر صحيحة." }, { status: 400 });
  }
  if (!isIsoDate(body.departureDate) || (tripType === "round-trip" && !isIsoDate(body.returnDate))) {
    return Response.json({ error: "اختار تاريخ السفر، وتاريخ العودة للرحلة ذهاب وعودة." }, { status: 400 });
  }
  if (tripType === "round-trip" && body.returnDate! < body.departureDate) {
    return Response.json({ error: "تاريخ العودة لازم يكون بعد تاريخ الذهاب." }, { status: 400 });
  }
  if (!Number.isInteger(adults) || adults < 1 || adults > 9) {
    return Response.json({ error: "عدد المسافرين لازم يكون من 1 إلى 9." }, { status: 400 });
  }

  const searchBody: Record<string, string | number> = {
    origin,
    destination,
    departure_date: body.departureDate,
    adults,
    cabin_class: body.cabinClass,
    market: "EG",
  };
  const endpoint = tripType === "round-trip" ? "round-trip" : "one-way";
  if (tripType === "round-trip") searchBody.return_date = body.returnDate as string;

  try {
    const upstream = await fetch(`https://ignav.com/api/fares/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Api-Key": apiKey },
      body: JSON.stringify(searchBody),
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });

    if (!upstream.ok) {
      return Response.json({ error: "تعذر جلب أسعار الرحلات حالياً. راجع بيانات البحث وحاول مرة أخرى." }, {
        status: upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502,
      });
    }

    const payload: unknown = await upstream.json();
    return Response.json(parseFlightOptions(payload), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "تعذر الاتصال بخدمة الطيران. حاول مرة أخرى بعد قليل." }, { status: 502 });
  }
}
