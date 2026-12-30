# Cost-reduction plan: move off Supabase + Vercel to a single self-hosted VPS

## Status

- [x] **Step 1 — Supabase → PocketBase (code + data), on branch `v2`.**
  All database and storage calls now use PocketBase (`app/lib/pocketbase/server.ts`);
  the schema is in `pb_migrations/`; photos live in an `update_photos` collection.
  Record ids keep their Supabase UUIDs, so existing login sessions stay valid.
  `scripts/migrate-supabase-to-pocketbase.mjs` copies all data and photos
  (verified locally: every row and all 98 photos copied). Also added a local dev
  environment (`pnpm run dev:all`, `seed`, `db:reset`) — see the README.
- [x] Step 2 — Dockerfile + docker-compose (Next.js + PocketBase + Caddy).
  `Dockerfile`, `pocketbase.Dockerfile`, `docker-compose.yml`, `Caddyfile`.
  Running on the VPS; Caddy got a Let's Encrypt cert for
  `staging.pct-tracker.com`. Caddy exposes only `/api/files/*` from
  PocketBase; the admin UI is reachable via SSH tunnel to 127.0.0.1:8090.
- [x] Step 3 — VPS provisioning, GitHub Actions deploy, PocketBase backups.
  Verified 2026-12-28: OVH VPS-1 ordered, `deploy/setup.sh` run,
  `.env` in place, GitHub secrets set and the deploy workflow has deployed
  `v2` to `https://staging.pct-tracker.com` (DNS for the staging subdomain
  points at the VPS). SSH in as `ubuntu`; the `deploy` user only accepts
  the GitHub Actions key. Backups: daily at 03:00 UTC, keep 7, stored in
  the private Cloudflare R2 bucket `pct-tracker-backups` (bucket-scoped
  key); a manual backup landed in R2.
- [x] Step 4 — Cutover, done 2026-12-30.
  1. ~~Staging walkthrough~~ — done 2026-12-28: register, login, Strava
     link, photo update, tracker map, dashboard, password-reset email, and a
     manual sync (`{"synced":1}`). Fixed along the way: auth redirects going
     to `0.0.0.0` (`b3facf1`) and staging's `NEXT_PUBLIC_*` URLs (were
     `http://` and `:8090`).
  2. ~~Daily sync timer~~ — done 2026-12-28: `deploy/pct-sync.{service,timer}`
     installed and enabled on the VPS; a manual run returned `{"synced":0}`.
  3. ~~Data copy~~ — `migrate:supabase` run through an SSH tunnel: 67 users,
     2,643 activity stats, 130 updates, 52 subscriptions, all 98 photos now
     served from PocketBase (none left on Supabase).
  4. ~~DNS + domain~~ — `pct-tracker.com` and `www` A records point at the
     VPS (DNS stays hosted on Vercel); server `.env` uses
     `https://pct-tracker.com` for `DOMAIN` and both `NEXT_PUBLIC_*` URLs;
     Strava callback domain is `pct-tracker.com`. Caddy redirects `www` to
     the bare domain.
  5. ~~Repo~~ — `v2` merged to `main`; `vercel.json` deleted; the deploy
     workflow now triggers on `main` only.
- [ ] Step 5 — Aftercare (from 2027-01-06, a week after cutover).
  - Remove the `staging` A record in Vercel DNS (Caddy no longer serves it).
  - Delete the Vercel **project** only. Keep the domain in the Vercel
    account: its DNS (including Resend's SPF/DKIM records) lives there.
  - Pause or delete the Supabase project after a last check that nothing
    still reads from it.

## Context

The goal is to get ahead of future hosting costs before the app's usage grows,
rather than reacting once a bill shows up. Current stack: Supabase (Postgres +
file storage), Vercel (Next.js hosting + 1 daily cron job), Resend (transactional
email). Initial instinct: Supabase → PocketBase, Resend stays, Vercel replacement
undecided. Decision made: willing to take on VPS ops work to get the lowest
possible cost.

**Actual current usage (verified live via Supabase MCP against project 2026-08-05):**
- Supabase org plan: **Free** ($0/mo currently)
- Postgres DB size: **13 MB** (free limit: 500 MB)
- Storage (`update-photos` bucket): **25 MB across 95 files** (free limit: 1 GB)
- 54 users, 1,145 `activity_stats` rows, 116 `trail_updates`, 934 `error_logs` rows
- Free-tier "pause after 7 days idle" risk is already avoided — the daily
  `/api/cron/sync` job touches the DB every day, keeping the project warm.

**Runway before Supabase/Vercel would force a paid plan** (extrapolated from the
numbers above, not exact):
- **Storage (1 GB cap) is the tightest constraint.** 95 photos ≈ 263 KB avg. Many
  current users are still early in their hike and haven't posted much yet — a
  full season's worth of photos per user (~15-20) would be ~4-5 MB/user, so the
  1 GB cap is plausibly reached somewhere around **200-400 fully-active users**,
  well before the DB or egress caps bite.
- DB (500 MB cap): at ~240 KB/user currently, ~2,000+ users before hitting it.
- Egress (5 GB/mo free): usage-pattern dependent (repeat tracker-page viewers),
  hard to pin down, but Vercel's own Image Optimization caching at the edge
  keeps repeat-viewer egress from Supabase bounded to unique images.
- **Vercel Hobby** (100 GB transfer, 1M function invocations/mo) has far more
  headroom than Supabase storage at this app's traffic pattern — realistically
  not a near-term constraint. Its real limitation is a **non-commercial ToS
  clause**, not usage.
- **Bottom line: no forced cost is imminent** — likely a full hiking season or
  more of runway. This migration is proactive, not urgent, which means it's safe
  to do carefully rather than rushed.

## Recommended target stack

One VPS (**OVHcloud VPS-1 in Hillsboro, OR, ~$5–6.50/mo** — 2 vCores, 4 GB
RAM, 40 GB NVMe, unlimited traffic, free daily system-disk backups) running,
via Docker Compose:

*Provider re-evaluated 2026-11-01.* The original pick, Hetzner CX23 (~$4.49),
no longer works: Hetzner raised prices twice in 2026, CX/CAX plans have been
unorderable since ~September, they're EU-only (~100–150 ms extra latency for
US West Coast hikers), and Hetzner's cheapest US plan is now ~$20/mo. OVH's
VPS-1 is the cheapest 4 GB box in a US datacenter; 4 GB matters because the
deploy builds Next.js on the server. Fallback: DigitalOcean 2 GB ($12/mo)
works unchanged. Rejected: Netcup ARM (often 12-month terms), Oracle free tier
(idle reclamation, capacity errors), Fly.io (would replace the Compose/Caddy
setup), PocketHost (PocketBase only).
- **Next.js app** (same codebase, containerized)
- **PocketBase** (single Go binary) replacing *both* Supabase Postgres and
  Supabase Storage — PocketBase stores structured data in SQLite and can store
  uploaded files directly on collection records, so photos no longer need a
  separate S3/R2 bucket at all.
- **Caddy** as reverse proxy for automatic HTTPS (replaces Vercel's edge/TLS).
- **Resend stays unchanged** — it's accessed purely via HTTPS API calls from
  the app, independent of where the app is hosted; already cheap (3,000
  emails/mo free, 100/day cap) and plenty for this app's transactional volume.
- The existing daily sync cron becomes a Linux cron entry / systemd timer that
  hits an internal endpoint — no need to rewrite `syncUser`'s logic into
  PocketBase JS hooks.

This was chosen over two other viable options given the "self-host everything"
ops tolerance in exchange for the lowest cost:
- *Self-host Supabase itself* (Docker stack) would require **zero app code
  changes** but needs 4-8 GB RAM (~$10-20/mo VPS) to run its 10+ containers —
  more expensive and heavier to operate for what this app actually uses
  (no Realtime, no Supabase Auth, no Edge Functions — just Postgres + Storage).
- *Neon (managed Postgres) + Cloudflare R2 + keep Vercel* avoids VPS ops
  entirely and stays on generous free tiers, but requires the same database-
  layer rewrite as PocketBase anyway (Neon has no PostgREST, so the existing
  `supabase-js` query-builder calls would still all need rewriting to raw SQL)
  — so it has comparable code effort to PocketBase but costs more once paid
  tiers kick in and doesn't remove separate file-storage billing.

## Why the code-migration effort is smaller than it looks

The app **does not use Supabase Auth** — login/register/reset-password/sessions
are already fully custom (`bcryptjs` password hashing + `jose` JWTs in
`app/api/auth/email/*`, `app/lib/session.ts`). This is the part of a typical
Supabase migration that usually hurts most, and it's already a non-issue here:
PocketBase's built-in auth collection type isn't needed — the `users` table
just becomes a plain PocketBase collection, keeping today's auth flow untouched.

## Migration scope

**Files that call `createServiceClient()` / `supabase-js` and need their query
calls ported to the PocketBase JS SDK** (grep confirmed this is the full list):
`app/api/account/route.ts`, `app/api/auth/callback/route.ts`,
`app/api/auth/email/{forgot-password,login,register,reset-password}/route.ts`,
`app/api/cron/sync/route.ts`, `app/api/latest/[slug]/route.ts`,
`app/api/settings/route.ts`, `app/api/stats/[slug]/route.ts`,
`app/api/subscribe/route.ts`, `app/api/updates/route.ts`,
`app/api/updates/[slug]/route.ts`, `app/api/updates/upload/route.ts`,
`app/dashboard/page.tsx`, `app/lib/{logger,progress,strava,sync}.ts`,
`app/lib/supabase/{client,server}.ts` (becomes `app/lib/pocketbase/*`),
`app/tracker/[slug]/layout.tsx`. Every call follows the same
`.from("table").select(...).eq(...)` / `.upsert(...)` pattern, so this is
repetitive-but-mechanical work, not novel design per file.

**Schema**: `schema.sql`'s 9 tables (`users`, `sync_state`, `activity_stats`,
`latest_position`, `trail_updates`, `password_reset_tokens`, `subscriptions`,
`error_logs`, and the already-dead `activities` table — see security note
below) map to 8 PocketBase collections (drop `activities`, it's unused with 0
rows).

**Storage**: `app/api/updates/upload/route.ts` (`supabase.storage.from(...).upload/getPublicUrl`)
becomes a PocketBase file-field upload on the `trail_updates` record. Update
`next.config.ts`'s `images.remotePatterns` from the Supabase URL to the new
PocketBase file URL pattern (`/api/files/{collection}/{recordId}/{filename}`).

**One-time data migration**: 54 users / ~2,300 total rows and 95 photos (25 MB)
— small enough for a simple one-off script (export via SQL, re-insert through
the PocketBase admin API; re-upload photos from their current public Supabase
URLs).

**Deployment**: replace Vercel's git-push auto-deploy with a small GitHub
Actions workflow that SSHs into the VPS and runs `docker compose up -d --build`.

## Verification

- After porting each file, run `npx tsc --noEmit` and the existing Vitest suite
  (`npx vitest run`) — the trail-math logic in `app/lib/pct-filter.ts` is
  storage-agnostic and shouldn't need changes.
- Stand up the VPS stack in parallel with the live Supabase/Vercel deployment
  (different subdomain), migrate a copy of the data, and manually walk through:
  register, login, Strava OAuth link, post an update with a photo, dashboard
  stats, `/tracker/[slug]` map rendering, and the daily sync cron firing once
  via manual trigger — before cutting DNS over.
- Keep the Supabase project (still free) alive read-only for a week after
  cutover as a rollback safety net before deciding whether to delete it.

## Security note (found during this investigation, unrelated to the migration)

Supabase's advisor flagged that **`public.activities` has Row Level Security
disabled**, exposing it to anyone with the anon key. It appears to be an unused
legacy table (0 rows, not referenced anywhere in the current codebase per grep).
Recommend either dropping the table or running
`ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;` — not applied here
since this was a read-only planning session and it's outside this task's scope,
but should be fixed regardless of the migration decision.
