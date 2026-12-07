export function getSupabasePublicConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) return null;

  try {
    const parsedUrl = new URL(url);
    if (!(["http:", "https:"].includes(parsedUrl.protocol)) || !parsedUrl.hostname) return null;
  } catch {
    return null;
  }

  return { url, publishableKey };
}
