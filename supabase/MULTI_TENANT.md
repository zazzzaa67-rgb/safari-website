# Multi-tenant database rollout

This is a forward-only rollout. Do not edit or rerun
supabase/migrations/20261202000000_initial_schema.sql on a database where it
already ran. The new migration requires that schema as its baseline.

## New database

The migration runner applies the original schema first, then
20261203000000_multi_tenant_saas.sql, then
20261204000000_dashboard_media_analytics.sql, then
20261204010000_restore_server_read_grants.sql, then
20261204020000_package_hotel_room_pricing.sql. Locally, use supabase db reset
only against the local Supabase stack; it rebuilds the local database from all
migration files. For a new hosted project, link the project and push migrations
only after checking that the linked target is the intended new project.

## Existing database

1. Back up the database and inspect the Supabase migration history.
2. Confirm that 20261202000000_initial_schema.sql is recorded as applied and
   that the expected legacy tables/constraints match the migration.
3. If schema objects exist but the migration history is missing the old entry,
   reconcile migration history only after independently verifying the whole
   legacy schema. Do not run the old migration against those tables. If the
   schema is fully present but only the history entry is missing, the history
   repair command is supabase migration repair 20261202000000 --status applied --remote.
4. Review supabase migration list --remote, then apply the forward migrations
   with supabase db push --remote.
   It snapshots legacy row counts, maps the single-company data to Safari
   Travel, installs tenant constraints/policies, and aborts if a partial
   tenant_id rollout or row-count change is detected.

The migration intentionally fails if tables are missing or any scoped table
already contains tenant_id. Such a state requires a reviewed reconciliation
migration rather than a guessed backfill. It does not delete legacy content.
The airlines directory stays shared.

## First Safari owner

Create the intended user in Supabase Auth and require confirmed email. A trusted
server-side bootstrap call invokes public.bootstrap_safari_owner(email) with
that confirmed email. The function checks the service_role JWT, locks the Safari
tenant row, rejects a second owner, resolves the auth UUID at runtime, and
creates the first owner membership. The service role key must remain server
only. No frontend route should expose or invoke this operation.

Custom domains remain pending until a trusted DNS/HTTP verification process
updates verification_status and verified_at. No verification endpoint is part
of this stage. Public published content and customer inquiry routing use the
verified host. Local development uses the Safari tenant on localhost only.

The Next.js app has a tenant-aware public site, staff login, and admin pages for
analytics, programs, inquiries, and tenant settings. Authenticated management
uses the user's RLS-scoped session. Public content reads and writes to inquiries
use a server-only Supabase secret key after resolving the tenant from its host;
the secret key is never included in client modules. Anonymous users cannot
insert into the inquiries table directly.

The grant migration restores only the `service_role` table permissions needed
by trusted server routes. It is required after the dashboard migration;
without it, local tenant resolution can fail with `permission denied for table
tenants` even when the URL and key are correct.

The package-pricing migration adds Makkah and Madinah hotel names to each travel
package and a tenant-scoped `package_room_prices` table for per-person double,
triple, and quadruple occupancy prices. It applies composite foreign keys and
RLS policies; run it after the server-grants migration.

The dashboard migration creates `tenant_daily_visitors` and the public
`tenant-media` Storage bucket. Visitor counts are daily pseudonymous estimates:
the server stores an HMAC hash that changes each day, not the raw IP address.
Image object paths start with the tenant UUID, and Storage policies allow only
that tenant's owner, admin, or editor to upload, update, or delete files.

## Local SQL tests

supabase/tenant_rls.test.sql is a pgTAP transaction test. It creates test-only
users and tenants and rolls back its fixture data. It covers public-host
scoping, tenant membership isolation, role restrictions, inquiry access,
composite relationships, owner bootstrap/transfer, and disabled memberships.

This repository does not yet include a Supabase CLI config. Install the CLI
and Docker, run supabase init once from the repository root, then run
supabase start and supabase db reset. The reset is for the local stack only
and applies both migrations in order. Run the pgTAP file against the resulting
local database with psql and the local connection URL shown by supabase status.
The local runner requires pgTAP. Never point tests or reset commands at
production.

For a real upgrade-preservation rehearsal, use an isolated temporary database:
apply the legacy migration, then supabase/legacy_upgrade_seed.sql, the forward
migration, and supabase/legacy_upgrade_assertions.sql. The migration itself
snapshots and checks row counts. This environment has no Supabase CLI, Docker,
or psql, so neither SQL migration nor pgTAP suite was executed here.


