import { createHmac } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/server/supabase-admin";
import { resolveTenantForHost } from "@/lib/server/tenant-resolution";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const origin = request.headers.get("origin");
    let sameOrigin = false;
    try {
      sameOrigin = !!origin && new URL(origin).host.toLowerCase() === request.nextUrl.host.toLowerCase();
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) return new NextResponse(null, { status: 403 });

    const path = (await request.json()).path;
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.length > 300) {
      return NextResponse.json({ error: "Invalid page path." }, { status: 400 });
    }
    if (path.startsWith("/admin") || path.startsWith("/login") || path.startsWith("/api")) {
      return new NextResponse(null, { status: 204 });
    }

    const tenant = await resolveTenantForHost(request.nextUrl.host);
    if (!tenant) return new NextResponse(null, { status: 204 });

    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) return new NextResponse(null, { status: 204 });
    const day = new Date().toISOString().slice(0, 10);
    const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      ?? request.headers.get("x-real-ip")
      ?? "unknown";
    const userAgent = request.headers.get("user-agent") ?? "";
    const visitorHash = createHmac("sha256", secret).update(`${day}|${address}|${userAgent}`).digest("hex");
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("tenant_daily_visitors").upsert({
      tenant_id: tenant.id,
      visit_date: day,
      visitor_hash: visitorHash,
      first_path: path,
    }, { onConflict: "tenant_id,visit_date,visitor_hash", ignoreDuplicates: true });

    if (error) return NextResponse.json({ error: "Analytics storage is not ready." }, { status: 503 });
    return new NextResponse(null, { status: 204 });
  } catch {
    return NextResponse.json({ error: "Unable to record visit." }, { status: 400 });
  }
}
