import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { resolveTenantForHost } from "@/lib/server/tenant-resolution";

export const dynamic = "force-dynamic";

const recentSubmissions = new Map<string, number>();

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validDate(value: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  let originMatches = false;
  try {
    originMatches = !!origin && new URL(origin).host.toLowerCase() === request.nextUrl.host.toLowerCase();
  } catch {
    originMatches = false;
  }
  if (!originMatches) {
    return NextResponse.json({ error: "تعذر التحقق من مصدر الطلب." }, { status: 403 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 16 * 1024) return NextResponse.json({ error: "حجم الاستفسار أكبر من الحد المسموح." }, { status: 413 });

  const clientAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? request.headers.get("x-real-ip")
    ?? "unknown";
  const now = Date.now();
  if ((recentSubmissions.get(clientAddress) ?? 0) > now - 30_000) {
    return NextResponse.json({ error: "انتظر قليلًا قبل إرسال استفسار جديد." }, { status: 429 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "بيانات الطلب غير صالحة." }, { status: 400 });
  }

  const name = cleanText(payload.name, 120);
  const phone = cleanText(payload.phone, 30);
  const email = cleanText(payload.email, 254).toLowerCase();
  const serviceSlug = cleanText(payload.service_slug, 80).toLowerCase();
  const packageId = cleanText(payload.package_id, 36);
  const destination = cleanText(payload.requested_destination, 180);
  const travelDate = cleanText(payload.travel_date, 10);
  const customerMessage = cleanText(payload.message, 3500);
  const flightDetails = cleanText(payload.flight_details, 1400);
  const message = [
    customerMessage,
    flightDetails ? `تفاصيل الرحلة محل الاستفسار:\n${flightDetails}` : "",
  ].filter(Boolean).join("\n\n").slice(0, 5000);
  const travelerCount = payload.traveler_count === "" || payload.traveler_count == null
    ? null
    : Number(payload.traveler_count);

  if (name.length < 2 || phone.length < 7 || !/^[+\d()\-\s]+$/.test(phone)) {
    return NextResponse.json({ error: "اكتب الاسم ورقم هاتف صالحًا للتواصل." }, { status: 400 });
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "راجع صيغة البريد الإلكتروني." }, { status: 400 });
  }
  if (serviceSlug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(serviceSlug)) {
    return NextResponse.json({ error: "الخدمة المحددة غير صالحة." }, { status: 400 });
  }
  if (!validDate(travelDate) || (travelerCount !== null && (!Number.isInteger(travelerCount) || travelerCount < 1 || travelerCount > 50))) {
    return NextResponse.json({ error: "راجع تاريخ السفر وعدد المسافرين." }, { status: 400 });
  }

  try {
    const tenant = await resolveTenantForHost(request.nextUrl.host);
    if (!tenant) return NextResponse.json({ error: "تعذر تحديد الشركة لهذا الموقع." }, { status: 404 });
    const supabase = createSupabaseAdminClient();

    if (packageId) {
      const { data: program } = await supabase.from("travel_packages")
        .select("id")
        .eq("id", packageId)
        .eq("tenant_id", tenant.id)
        .eq("is_published", true)
        .maybeSingle();
      if (!program) return NextResponse.json({ error: "البرنامج غير متاح حاليًا." }, { status: 400 });
    }

    let serviceId: string | null = null;
    if (serviceSlug) {
      const { data: service } = await supabase.from("services")
        .select("id")
        .eq("tenant_id", tenant.id)
        .eq("slug", serviceSlug)
        .maybeSingle();
      serviceId = service?.id ?? null;
    }

    const { error } = await supabase.from("inquiries").insert({
      tenant_id: tenant.id,
      name,
      phone,
      email: email || null,
      service_slug: serviceSlug || null,
      service_id: serviceId,
      package_id: packageId || null,
      requested_destination: destination,
      travel_date: travelDate || null,
      traveler_count: travelerCount,
      message,
      status: "new",
    });
    if (error) return NextResponse.json({ error: "تعذر حفظ الاستفسار. حاول مرة أخرى." }, { status: 500 });

    recentSubmissions.set(clientAddress, now);
    for (const [address, timestamp] of recentSubmissions) {
      if (timestamp < now - 60_000) recentSubmissions.delete(address);
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "الخدمة غير جاهزة الآن. حاول مرة أخرى بعد قليل." }, { status: 503 });
  }
}
