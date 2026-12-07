import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const email = process.argv[2]?.trim().toLowerCase();
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run bootstrap:owner -- confirmed-user@example.com");
  process.exit(1);
}
if (!supabaseUrl || !secretKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_SECRET_KEY are required in .env.local.");
  process.exit(1);
}

if (process.env.BOOTSTRAP_SAFARI_OWNER_CONFIRM !== "yes") {
  console.error(`Set BOOTSTRAP_SAFARI_OWNER_CONFIRM=yes temporarily, then rerun for ${email}.`);
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

const { data, error } = await supabase.rpc("bootstrap_safari_owner", { p_verified_email: email });
if (error) {
  console.error(`Owner bootstrap failed: ${error.message}`);
  process.exit(1);
}

console.log(`Safari Travel owner assigned for ${email}. Tenant ID: ${data}`);
