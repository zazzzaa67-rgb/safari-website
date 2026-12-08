import { randomUUID } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { publicTenantContentTag } from "@/lib/server/cache-tags";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const maxBodyBytes = 9 * 1024 * 1024;
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};

async function readLimitedBody(request: NextRequest) {
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBodyBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Request(request.url, { method: "POST", headers: request.headers, body: merged });
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host.toLowerCase() !== request.nextUrl.host.toLowerCase()) {
    return NextResponse.json({ error: "تعذر التحقق من مصدر الطلب." }, { status: 403 });
  }

  const boundedRequest = await readLimitedBody(request);
  if (!boundedRequest) return NextResponse.json({ error: "حجم الطلب أكبر من الحد المسموح (8MB للصورة)." }, { status: 413 });

  let formData: FormData;
  try {
    formData = await boundedRequest.formData();
  } catch {
    return NextResponse.json({ error: "بيانات رفع الصورة غير صالحة." }, { status: 400 });
  }

  const tenantId = String(formData.get("tenant_id") ?? "");
  const packageId = String(formData.get("program_id") ?? "");
  const mode = String(formData.get("mode") ?? "program");
  const title = String(formData.get("title") ?? "").trim().slice(0, 180);
  const description = String(formData.get("description") ?? "").trim().slice(0, 1500);
  const altText = String(formData.get("alt_text") ?? "").trim().slice(0, 180);
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size < 1 || file.size > 8 * 1024 * 1024 || !extensions[file.type]) {
    return NextResponse.json({ error: "اختر صورة JPG أو PNG أو WebP أو AVIF أصغر من 8MB." }, { status: 400 });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: claims } = await supabase.auth.getClaims();
    const userId = typeof claims?.claims.sub === "string" ? claims.claims.sub : null;
    if (!userId) return NextResponse.json({ error: "سجّل الدخول من جديد." }, { status: 401 });

    const { data: membership } = await supabase.from("tenant_memberships")
      .select("tenant_id, role")
      .eq("tenant_id", tenantId)
      .eq("user_id", userId)
      .eq("status", "active")
      .maybeSingle();
    if (!membership || !["owner", "admin", "editor"].includes(membership.role)) {
      return NextResponse.json({ error: "ليس لديك صلاحية رفع صور لهذه الشركة." }, { status: 403 });
    }

    const { data: program } = mode === "portfolio" ? { data: { id: "portfolio" } } : await supabase.from("travel_packages").select("id")
      .eq("tenant_id", tenantId).eq("id", packageId).maybeSingle();
    if (!program) return NextResponse.json({ error: "البرنامج غير موجود في هذه الشركة." }, { status: 404 });

    const objectPath = mode === "portfolio"
      ? `${tenantId}/portfolio/${randomUUID()}.${extensions[file.type]}`
      : `${tenantId}/programs/${packageId}/${randomUUID()}.${extensions[file.type]}`;
    const { error: uploadError } = await supabase.storage.from("tenant-media").upload(objectPath, file, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (uploadError) return NextResponse.json({ error: "تعذر رفع الصورة. تأكد من تطبيق Migration التخزين." }, { status: 503 });

    const { data: publicUrl } = supabase.storage.from("tenant-media").getPublicUrl(objectPath);
    if (mode === "portfolio") {
      const { error: portfolioError } = await supabase.from("portfolio_items").insert({
        tenant_id: tenantId, title, description, alt_text: altText || title,
        image_url: publicUrl.publicUrl, is_published: formData.get("is_published") === "on",
      });
      if (portfolioError) {
        await supabase.storage.from("tenant-media").remove([objectPath]);
        return NextResponse.json({ error: "تعذر حفظ بيانات الصورة. تأكد من تطبيق Migration المعرض." }, { status: 400 });
      }
      revalidateTag(publicTenantContentTag(tenantId), { expire: 0 });
      return NextResponse.json({ success: true }, { status: 201 });
    }
    const { data: existing } = await supabase.from("package_images").select("sort_order")
      .eq("tenant_id", tenantId).eq("package_id", packageId).order("sort_order", { ascending: false }).limit(1);
    const { error: insertError } = await supabase.from("package_images").insert({
      tenant_id: tenantId,
      package_id: packageId,
      image_url: publicUrl.publicUrl,
      alt_text: altText,
      sort_order: (existing?.[0]?.sort_order ?? -1) + 1,
    });
    if (insertError) {
      await supabase.storage.from("tenant-media").remove([objectPath]);
      return NextResponse.json({ error: "تعذر ربط الصورة بالبرنامج." }, { status: 500 });
    }

    revalidateTag(publicTenantContentTag(tenantId), { expire: 0 });
    return NextResponse.json({ success: true, imageUrl: publicUrl.publicUrl }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "تعذر إكمال رفع الصورة." }, { status: 500 });
  }
}
