## Safari Website

Arabic RTL travel website built with Next.js App Router, React, TypeScript, and Tailwind CSS 4. Existing features include the homepage, service detail pages, Ignav flight search, and StayingAPI hotel search.

## Local development

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and fill in the provider values.
3. Start the app with `npm run dev` and open `http://localhost:3000`.

Keep `IGNAV_API_KEY` and `STAYING_API_KEY` server-only. Do not add a `NEXT_PUBLIC_` prefix to either key.

## Supabase setup

Database setup is documented in [supabase/MULTI_TENANT.md](supabase/MULTI_TENANT.md). The original migrations remain unchanged. Forward migrations add company-scoped image storage, privacy-preserving visit counts, required server-side table grants, and Umrah/Hajj hotel and occupancy pricing. Live flight and hotel search results are intentionally not saved in the database.

Set these project values in `.env.local` for the Supabase integration:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only; used for trusted public-content reads, inquiry writes, visit counts, and the one-time owner bootstrap)

Company staff sign in at `/login`. Platform administrators sign in separately at `/platform-login`; the server verifies the `platform_admins` record before allowing access. `/admin` checks the signed-in user's active company memberships, while `/platform` checks the separate platform-admin registry. Public account creation is intentionally not provided. Create or invite users in Supabase Dashboard under Authentication, then confirm their email before assigning a role.

To assign the first Safari Travel owner, first create/invite a user in Supabase Dashboard → Authentication → Users and confirm that email. In PowerShell, run `$env:BOOTSTRAP_SAFARI_OWNER_CONFIRM="yes"; npm run bootstrap:owner -- confirmed-email@example.com; Remove-Item Env:BOOTSTRAP_SAFARI_OWNER_CONFIRM`. The script calls the migration's `bootstrap_safari_owner` function using the server-only secret key. It refuses to run without the explicit confirmation variable; the database function also verifies the confirmed Auth email and refuses if an owner already exists. Never expose `SUPABASE_SECRET_KEY` to browser code or commit `.env.local`.

The dashboard includes visit and inquiry charts, customer inquiry tracking, program editing and publishing, image uploads, and company branding/contact/SEO settings. Content changes use the signed-in user's Supabase session and tenant RLS. Public inquiry submissions use a server route because anon table inserts are disabled. Images are stored in the public `tenant-media` bucket; uploads and deletes are limited by tenant membership.

### Platform administration

The platform console is separate from each company's workspace and is available at `/platform`. Platform administrators use `/platform-login`. The console can create tenants, connect each one to an already-confirmed Supabase Auth user as its first owner, activate/deactivate a tenant, and verify custom domains using DNS TXT challenges. It does not provision Auth passwords or expose the Supabase secret key to the browser.

To hand Safari Travel to a client, invite the client's email under Supabase Dashboard → Authentication → Users and have them accept the invitation and confirm their email. Apply `supabase/migrations/20261207120000_platform_owner_handoff.sql`, then open `/platform/tenants` and use the Safari ownership handoff form with that confirmed email. The change is atomic: the client becomes Safari's active owner, the previous owner becomes an admin in Safari, and the platform-admin account is unchanged. The event is written to the platform audit log.

The production Vercel URL resolves to the active `safari-travel` tenant as a temporary default. For a deterministic mapping, set `SAFARI_DEFAULT_HOST` in Vercel → Project Settings → Environment Variables for **Production** to the exact primary `*.vercel.app` hostname (without `https://`), then redeploy. The host must be assigned to this Vercel project. Preview deployments and unmatched custom domains do not fall back to Safari; each company custom domain must be verified and mapped to its tenant.

Apply `supabase/migrations/20261206000000_platform_admin_console.sql` after the previous migrations. Then create and confirm your own Auth user in Supabase Dashboard → Authentication → Users. Bootstrap the first platform administrator from PowerShell:

```powershell
$env:BOOTSTRAP_PLATFORM_ADMIN_CONFIRM = "yes"
npm run bootstrap:platform-admin -- your-confirmed-email@example.com
Remove-Item Env:BOOTSTRAP_PLATFORM_ADMIN_CONFIRM
```

The one-time bootstrap refuses to run if a platform administrator already exists. Sign in through `/login`; platform administrators land on `/platform`. To add a company, first create/confirm its owner's Auth account, then use the companies section. For a domain, add it in the domains section, publish the displayed TXT record in your DNS provider, and select **تحقق من TXT**. DNS hosting/website records still need to point to your hosting provider separately.

After applying the platform console migration, also apply `supabase/migrations/20261207000000_platform_tenant_read_grants.sql`. It grants the server role read access only to the membership and profile columns needed to show company owners; it does not change RLS policies.

Apply `supabase/migrations/20261207120000_platform_owner_handoff.sql` after the platform console and platform tenant read-grants migrations to enable the Safari ownership handoff action.

For a fresh database, apply all migrations in timestamp order. If migrations through `20261204000000_dashboard_media_analytics.sql` are already applied, apply `20261204010000_restore_server_read_grants.sql`, then `20261204020000_package_hotel_room_pricing.sql`. If the server-grants migration is already applied, apply only the package-pricing migration. Do not rerun migrations already recorded as applied or run the original schema migration against an existing database.

## Checks

- `npm run lint`
- `npx tsc --noEmit --incremental false`
- `npm run build`

### Invitation and password setup

Set Supabase Authentication → URL Configuration → Site URL to the deployed Safari URL (for example, `https://safari-website-delta.vercel.app`), not `http://localhost:3000`. Add the production URL and `http://localhost:3000/**` to Redirect URLs for the environments you use.

In Authentication → Email Templates, use the following links so the app verifies Supabase's one-time token on the server and then lets the invited person choose a password:

- **Invite user**: `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=invite">Accept invitation and create your password</a>`
- **Confirm signup**: `<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email">Confirm email and create your password</a>`

Replace the confirmation link in each template with the corresponding link above while retaining any surrounding email copy. Then resend the invite/confirmation from Authentication → Users. Old emails keep their old localhost link and must be resent.

The confirmation route validates only supported Supabase OTP types and redirects to a fixed in-app password page. After password setup, an active company member enters the company dashboard; otherwise the user is signed out and sees a notice that an administrator must activate the membership. Password creation does not grant company access or change any role.
To set a password for an already-confirmed Auth user from a trusted local terminal, run $env:SET_AUTH_USER_PASSWORD_CONFIRM="yes"; npm run auth:set-password -- confirmed-user@example.com; Remove-Item Env:SET_AUTH_USER_PASSWORD_CONFIRM. The script asks for the password twice without echoing it and uses the server-only SUPABASE_SECRET_KEY; it refuses unconfirmed users. Share a temporary password with the user through a secure channel and have them change it after signing in.