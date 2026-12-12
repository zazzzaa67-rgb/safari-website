import { createClient } from "@supabase/supabase-js";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd());

const email = process.argv[2]?.trim().toLowerCase();
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY;
const confirmation = process.env.SET_AUTH_USER_PASSWORD_CONFIRM;

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Usage: npm run auth:set-password -- confirmed-user@example.com");
  process.exit(1);
}
if (!supabaseUrl || !secretKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_SECRET_KEY are required in .env.local.");
  process.exit(1);
}
if (confirmation !== "yes") {
  console.error("Set SET_AUTH_USER_PASSWORD_CONFIRM=yes temporarily, then rerun.");
  process.exit(1);
}
if (!process.stdin.isTTY || !process.stdout.isTTY) {
  console.error("Run this command in an interactive terminal so the password can be entered without echo.");
  process.exit(1);
}

function readSecret(prompt) {
  process.stdout.write(prompt);
  const input = process.stdin;
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error) => {
      input.removeListener("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (buffer) => {
      const character = buffer.toString("utf8");
      if (character === "\u0003") return finish(new Error("Cancelled."));
      if (character === "\r" || character === "\n") return finish();
      if (character === "\u007f" || character === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += character;
    };
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

const password = await readSecret("New password (input hidden): ");
const confirmationPassword = await readSecret("Repeat password (input hidden): ");
if (password.length < 10 || password.length > 128) {
  console.error("Password must be between 10 and 128 characters.");
  process.exit(1);
}
if (password !== confirmationPassword) {
  console.error("The passwords do not match.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
});

let targetUser;
for (let page = 1; page <= 100; page += 1) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) {
    console.error(`Could not look up the user: ${error.message}`);
    process.exit(1);
  }
  targetUser = data.users.find((user) => user.email?.toLowerCase() === email);
  if (targetUser || data.users.length < 1000) break;
}

if (!targetUser) {
  console.error(`No Auth user found for ${email}. Check the email and invite/create the account first.`);
  process.exit(1);
}
if (!targetUser.email_confirmed_at) {
  console.error("This user's email is not confirmed yet. Ask them to confirm the invitation before setting a password.");
  process.exit(1);
}

const { error } = await supabase.auth.admin.updateUserById(targetUser.id, { password });
if (error) {
  console.error(`Password update failed: ${error.message}`);
  process.exit(1);
}

console.log(`Password updated for confirmed account ${email}. The password was not printed or saved.`);
