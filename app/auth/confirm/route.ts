import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const allowedOtpTypes = new Set<EmailOtpType>(["invite", "email", "signup", "recovery"]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");

  if (!tokenHash || !rawType || !allowedOtpTypes.has(rawType as EmailOtpType)) {
    return NextResponse.redirect(new URL("/auth/error", request.url), 303);
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: rawType as EmailOtpType });
    if (error) return NextResponse.redirect(new URL("/auth/error", request.url), 303);

    const response = NextResponse.redirect(new URL("/auth/set-password", request.url), 303);
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
  } catch {
    return NextResponse.redirect(new URL("/auth/error", request.url), 303);
  }
}
