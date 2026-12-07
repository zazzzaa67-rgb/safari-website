import { parseHotelResults, readRecord } from "@/lib/server/stayingapi";

type HotelSearchRequest = {
  location?: unknown;
  checkIn?: unknown;
  checkOut?: unknown;
  adults?: unknown;
  rooms?: unknown;
  currency?: unknown;
};

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function retryAfterSeconds(response: Response): number {
  const value = Number(response.headers.get("Retry-After"));
  return Number.isFinite(value) && value > 0 ? Math.min(value, 15) : 3;
}

function resultResponse(payload: unknown, retryAfter = 3): Response {
  const root = readRecord(payload);
  const data = readRecord(root?.data);

  if (data?.status === "failed") {
    return Response.json({ status: "failed", error: "تعذر العثور على أسعار فنادق مطابقة. جرّب وجهة أو تواريخ أخرى." });
  }

  if (data?.status === "pending" || data?.status === "running") {
    return Response.json({ status: "processing", jobId: data.jobId, retryAfter });
  }

  const hotels = parseHotelResults(payload);
  const meta = readRecord(root?.meta);
  return Response.json({
    status: "completed",
    hotels,
    partial: meta?.partial === true,
    warnings: Array.isArray(meta?.warnings) ? meta.warnings : [],
  }, { headers: { "Cache-Control": "no-store" } });
}

function providerError(status: number): Response {
  const errorStatus = status >= 400 && status < 500 ? status : 502;
  return Response.json({ error: "تعذر جلب أسعار الفنادق حالياً. راجع بيانات البحث وحاول مرة أخرى." }, { status: errorStatus });
}

export async function POST(request: Request) {
  const apiKey = process.env.STAYING_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "خدمة أسعار الفنادق غير مهيأة حالياً." }, { status: 503 });
  }

  let body: HotelSearchRequest;
  try {
    const payload: unknown = await request.json();
    if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
      return Response.json({ error: "بيانات البحث غير مكتملة." }, { status: 400 });
    }
    body = payload as HotelSearchRequest;
  } catch {
    return Response.json({ error: "بيانات البحث غير مكتملة." }, { status: 400 });
  }

  const location = typeof body.location === "string" ? body.location.trim() : "";
  const adults = Number(body.adults);
  const rooms = Number(body.rooms);
  const allowedCurrencies = ["EGP", "SAR", "AED", "USD", "EUR"];
  const currency = typeof body.currency === "string" && allowedCurrencies.includes(body.currency) ? body.currency : "EGP";

  if (location.length < 2 || location.length > 100) {
    return Response.json({ error: "اكتب اسم مدينة أو وجهة للبحث." }, { status: 400 });
  }
  if (!isIsoDate(body.checkIn) || !isIsoDate(body.checkOut) || body.checkOut <= body.checkIn) {
    return Response.json({ error: "اختار تاريخ وصول ومغادرة صحيحين." }, { status: 400 });
  }
  if (!Number.isInteger(adults) || adults < 1 || adults > 16 || !Number.isInteger(rooms) || rooms < 1 || rooms > 8) {
    return Response.json({ error: "راجع عدد النزلاء والغرف." }, { status: 400 });
  }

  const params = new URLSearchParams({
    location,
    checkIn: body.checkIn,
    checkOut: body.checkOut,
    adults: String(adults),
    rooms: String(rooms),
    "propertyType[]": "hotel",
    platforms: "booking,google",
    limit: "8",
    sort: "price_asc",
    currency,
  });

  try {
    const upstream = await fetch(`https://api.stayingapi.com/v1/search?${params}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });

    const payload: unknown = await upstream.json();
    if (!upstream.ok && upstream.status !== 202) return providerError(upstream.status);

    const data = readRecord(readRecord(payload)?.data);
    if (upstream.status === 202 && typeof data?.jobId === "string") {
      return Response.json({
        status: "processing",
        jobId: data.jobId,
        retryAfter: retryAfterSeconds(upstream),
      }, { status: 202, headers: { "Cache-Control": "no-store" } });
    }

    return resultResponse(payload, retryAfterSeconds(upstream));
  } catch {
    return Response.json({ error: "تعذر الاتصال بخدمة الفنادق. حاول مرة أخرى بعد قليل." }, { status: 502 });
  }
}

export async function GET(request: Request) {
  const apiKey = process.env.STAYING_API_KEY;
  if (!apiKey) {
    return Response.json({ error: "خدمة أسعار الفنادق غير مهيأة حالياً." }, { status: 503 });
  }

  const jobId = new URL(request.url).searchParams.get("jobId") ?? "";
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(jobId)) {
    return Response.json({ error: "معرّف البحث غير صالح." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`https://api.stayingapi.com/v1/jobs/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const payload: unknown = await upstream.json();
    if (!upstream.ok) return providerError(upstream.status);
    return resultResponse(payload, retryAfterSeconds(upstream));
  } catch {
    return Response.json({ error: "تعذر متابعة البحث عن الفنادق. حاول مرة أخرى." }, { status: 502 });
  }
}



