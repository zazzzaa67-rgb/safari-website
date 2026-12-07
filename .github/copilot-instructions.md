# Repository instructions

## Project

- Next.js 16 App Router, React 19, TypeScript, and Tailwind CSS 4; the public site is Arabic with RTL metadata and layout.
- Supabase is used for authentication, PostgreSQL data, RLS, RPC functions, and the public `tenant-media` Storage bucket.
- The application is multi-tenant. Public content is resolved by verified custom domain, with `safari-travel` used for localhost in development.
- The UI is predominantly RTL/Arabic. Preserve existing Arabic copy and use existing workspace/platform CSS patterns.

## Setup and commands

- Install: `npm install`
- Configure: copy `.env.example` to `.env.local`, then provide the public Supabase URL/key and server-only Supabase/provider keys.
- Development: `npm run dev`, then open `http://localhost:3000`.
- Production build: `npm run build`
- Production server: `npm run start`
- ESLint: `npm run lint`
- Lint one file: `npx eslint <path>`
- TypeScript: `npx tsc --noEmit --incremental false`

There is no JavaScript unit-test runner or test script in `package.json`. The SQL pgTAP suite is run against an isolated local database:

```powershell
psql "<local Supabase connection URL>" -f supabase/tenant_rls.test.sql
```

Run it only against disposable local/test databases. For upgrade-preservation rehearsal, apply the legacy migration, seed fixture data, apply the forward migration, and run `supabase/legacy_upgrade_assertions.sql`; never point these commands at production.

## Supabase and migrations

- Supabase migrations are forward-only and live in `supabase/migrations/`, in timestamp order.
- The baseline is `20261202000000_initial_schema.sql`. Do not edit or rerun it when its history entry is already applied.
- For an existing database, inspect migration history and use forward migrations only. Details and upgrade conditions are in `supabase/MULTI_TENANT.md`.
- For a fresh local database, initialize/start Supabase and reset the local stack before database tests. This repository has no committed `supabase/config.toml`.
- Tenant-scoped tables use composite tenant-aware foreign keys for relationships. When adding or changing tenant data, include `tenant_id` and scope every read/write/delete by it.
- Public anonymous Supabase clients must not be used for inquiry inserts or privileged operations. The inquiry API route validates and writes through the server admin client.
- Storage object paths in `tenant-media` start with the tenant UUID. Preserve tenant ownership and RLS constraints for uploads/deletes.

## Architecture

- `app/`: Next.js App Router pages, layouts, API routes, and server actions.
- `app/admin/`: authenticated tenant workspace; `app/platform/`: separate platform-administrator console.
- `app/api/`: server routes for inquiries, analytics, and live flight/hotel/provider operations.
- `components/`: reusable public, admin, service, and UI components.
- `lib/server/`: server-only tenant resolution, Supabase admin access, public content, tenant membership, and platform authorization.
- `lib/supabase/`: browser and cookie-aware server Supabase clients plus public environment validation.
- `lib/data/`: static fallback/navigation/image/service data.
- `lib/types/`: shared cross-component TypeScript types.
- `supabase/migrations/`: schema, RLS, RPC, and storage migrations.

Important request/data flow:

1. `proxy.ts` refreshes Supabase auth cookies on matched requests.
2. Public pages use `lib/server/public-content.ts`, which derives the tenant from the request host and loads public tenant settings/content.
3. Tenant staff pages call `requireActiveMembership()` and must remain RLS-scoped to the signed-in user's active tenant membership.
4. `/platform` uses `requirePlatformAdmin()` and server-side service-role RPCs; browser code must not receive `SUPABASE_SECRET_KEY`.
5. Public inquiry and analytics routes resolve the tenant by host and use `createSupabaseAdminClient()` for trusted writes.

## Authentication and authorization

- Tenant roles are `owner`, `admin`, `editor`, and `staff`.
- Use `requireActiveMembership(tenantId?, allowedRoles?)` for tenant work. Do not implement authorization only in page markup.
- Server actions should verify membership and allowed roles before every mutation.
- `/platform` is distinct from tenant `/admin`; use `requirePlatformAdmin()` rather than a tenant membership check.
- The first tenant owner and platform admin are bootstrapped only with confirmed Supabase Auth users:
  - `$env:BOOTSTRAP_SAFARI_OWNER_CONFIRM="yes"; npm run bootstrap:owner -- confirmed-email@example.com; Remove-Item Env:BOOTSTRAP_SAFARI_OWNER_CONFIRM`
  - `$env:BOOTSTRAP_PLATFORM_ADMIN_CONFIRM="yes"; npm run bootstrap:platform-admin -- confirmed-email@example.com; Remove-Item Env:BOOTSTRAP_PLATFORM_ADMIN_CONFIRM`
- Never expose or add `NEXT_PUBLIC_` to `SUPABASE_SECRET_KEY`, `IGNAV_API_KEY`, or `STAYING_API_KEY`.

## Server/client conventions

- Mark modules that contain server-only credentials or Node APIs with `import "server-only"` as appropriate.
- Use `@/` for workspace imports; it maps to the repository root.
- Server Components and server actions are the default for data access; add `"use client"` only for browser state/events.
- Public provider search and inquiry operations must keep provider credentials on the server. Live flight/hotel results are not persisted.
- Preserve `server-only` boundaries: `lib/server/supabase-admin.ts` may only be used from server code.
- Revalidate affected paths after server-action mutations and redirect with existing query status values for admin feedback.
- Validate FormData lengths, numeric ranges, dates, enums, slugs, currencies, and tenant/program relations before inserts or updates.
- Follow existing Arabic error/success strings and `workspace-*` / `platform-*` class naming in admin screens.

## Next.js version note

- This is Next.js 16.4.6, not an assumed older Next.js API set. Before changing App Router behavior, routing, server actions, proxy, caching, or metadata, read the relevant guide under `node_modules/next/dist/docs/01-app/`.
