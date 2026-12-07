import "server-only";
import { createClient } from "@supabase/supabase-js";

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secretKey) throw new Error("Server Supabase credentials are not configured.");

  try {
    const parsed = new URL(url);
    if (!(["https:", "http:"].includes(parsed.protocol)) || !parsed.hostname) throw new Error();
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a valid project URL.");
  }

  return createClient(url, secretKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}
