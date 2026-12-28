# PCT Tracker

A multi-user Pacific Crest Trail tracker built with Next.js, PocketBase, and MapLibre. Sign up with email/password or connect your Strava account to get a live map of your PCT progress with stats, trail updates, email subscriptions for followers, and a shareable public tracker page.

Most of this app was built in a weekend with Claude Code.

## Stack

| Layer | Technology |
|-------|-----------|
| Framework | [Next.js 15](https://nextjs.org) |
| Language | TypeScript |
| Styling | [Tailwind CSS v4](https://tailwindcss.com) |
| Database | [PocketBase](https://pocketbase.io) (SQLite + file storage) |
| Auth | Custom JWT sessions via [jose](https://github.com/panva/jose) — email/password or Strava OAuth |
| Map | [MapLibre GL JS](https://maplibre.org) |
| Email | [Resend](https://resend.com) |
| Linter/Formatter | [Biome](https://biomejs.dev) |
| Package manager | pnpm |
| Deployment | [Vercel](https://vercel.com) |

## Prerequisites

- Node.js 20.6+ (for `--env-file`)
- pnpm (`npm i -g pnpm`)
- A [Strava API application](https://www.strava.com/settings/api) *(optional — for Strava sync)*
- A [Resend](https://resend.com) account with a verified domain *(production only — locally, emails are logged instead of sent)*

## Getting Started

1. **Clone the repo**

   ```bash
   git clone git@github.com:NoahMLoomis/pct-tracker.git 
   cd pct-tracker
   ```

2. **Install dependencies**

   ```bash
   pnpm install
   ```

3. **Set up environment variables**

   ```bash
   cp .env.example .env
   ```

   The defaults run everything locally. Fill in `STRAVA_CLIENT_ID` / `STRAVA_CLIENT_SECRET` if you want Strava login and sync.

   | Variable | Description |
   |----------|-------------|
   | `POCKETBASE_URL` | URL the server uses to reach PocketBase (`http://127.0.0.1:8090` locally) |
   | `NEXT_PUBLIC_POCKETBASE_URL` | Public URL browsers load photos from |
   | `POCKETBASE_SUPERUSER_EMAIL` / `POCKETBASE_SUPERUSER_PASSWORD` | Superuser the app authenticates as (created for you locally) |
   | `SESSION_SECRET` | Random string (32+ chars) for signing session JWTs — different in every environment |
   | `NEXT_PUBLIC_BASE_URL` | `http://localhost:3000` for local dev, production URL for deployment |
   | `RESEND_API_KEY` | From your [Resend](https://resend.com) dashboard. Leave empty locally to log emails instead of sending them |
   | `RESEND_FROM_EMAIL` | Sender address on your verified Resend domain (e.g. `noreply@mail.yourdomain.com`) |
   | `EMAIL_REDIRECT_TO` | *(optional)* Send every email to this address instead of the real recipients |
   | `STRAVA_CLIENT_ID` | From your Strava API application *(optional)* |
   | `STRAVA_CLIENT_SECRET` | From your Strava API application *(optional)* |
   | `CRON_SECRET` | Protects the `/api/cron/sync` endpoint *(optional, required if using Strava sync)* |

4. **Start PocketBase + Next.js**

   ```bash
   pnpm run dev:all
   ```

   This downloads the pinned PocketBase binary if needed, applies the schema in `pb_migrations/`, creates the superuser from `.env`, and starts both servers (Ctrl-C stops both).

   - App: [http://localhost:3000](http://localhost:3000)
   - PocketBase admin UI: [http://127.0.0.1:8090/_/](http://127.0.0.1:8090/_/) (log in with the superuser from `.env`)

5. **Load some data** (in another terminal, while `dev:all` is running)

   ```bash
   pnpm run seed
   ```

   Creates `/tracker/demo` (log in as `demo@example.com` / `password123`) and `/tracker/demo-strava`.

## Local development

| Command | What it does |
|---------|--------------|
| `pnpm run dev:all` | PocketBase + Next.js together |
| `pnpm run dev` | Next.js only (expects PocketBase already running) |
| `pnpm run pb` | PocketBase only |
| `pnpm run seed` | (Re)create the demo users and their data |
| `pnpm run db:reset` | Wipe `pb_data/`, re-apply the schema and reseed (stop `dev:all` first) |
| `pnpm run migrate:supabase -- --dev` | Copy production data from Supabase into local PocketBase, scrubbed (see below) |

**Schema changes** go in a new file in `pb_migrations/` — PocketBase applies pending migrations on startup. Changes made in the admin UI are *not* saved as migrations.

**Emails** are never sent locally while `RESEND_API_KEY` is empty — they're logged to the terminal (and the `logs` collection) with their links, so password-reset links can be clicked from there.

**Cron sync** isn't scheduled locally. Trigger it with:

```bash
curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/sync
```

**Copying production data**: `migrate:supabase -- --dev` blanks every user's Strava tokens (a local sync would otherwise refresh them and invalidate production's copies, breaking the production sync) and replaces subscriber emails with `sub-<n>@example.invalid`. Password hashes are kept, so you can log in as yourself. It only reads from Supabase.

**Strava**: the production Strava app works locally, since Strava always allows `localhost` callbacks. Linking your own Strava account locally may rotate the token production holds for you — if your production sync starts erroring afterwards, relink Strava on the production dashboard.

## Deployment

> **In progress:** the app is moving from Supabase + Vercel to a single VPS running Next.js + PocketBase (see `hosting-migration-plan.md`). Until that's deployed, production still runs the Supabase version from `main`.

Production is one VPS running `docker-compose.yml` (Next.js, PocketBase, Caddy for HTTPS). Pushes to `main` deploy automatically via `.github/workflows/deploy.yml` (until cutover, pushes to `v2` deploy the staging server at `staging.pct-tracker.com`).

**First-time setup**

1. Order an OVHcloud VPS-1 in Hillsboro with Ubuntu 24.04 and your own SSH key (any Ubuntu VPS with 4 GB RAM works). OVH only installs the key at (re)install time; if you add it later, log in through the panel's KVM console and run `ssh-import-id gh:<github-user>`.
2. Generate the deploy key: `ssh-keygen -t ed25519 -f deploy_key -N ""`, then run the setup script on the server:
   `ssh ubuntu@<server-ip> "sudo bash -s -- '$(cat deploy_key.pub)'" < deploy/setup.sh`
   Point the domain's A/AAAA records at the server.
3. On the server, create `/opt/pct-tracker/.env` from `.env.example` with production values: `DOMAIN`, `NEXT_PUBLIC_BASE_URL` and `NEXT_PUBLIC_POCKETBASE_URL` = `https://$DOMAIN`, a strong `POCKETBASE_SUPERUSER_PASSWORD`, fresh `SESSION_SECRET`/`CRON_SECRET`, and the Strava/Resend keys. Then `chown deploy /opt/pct-tracker/.env && chmod 600 /opt/pct-tracker/.env`.
4. Add GitHub repo secrets: `DEPLOY_HOST` (server IP), `DEPLOY_SSH_KEY` (contents of `deploy_key`), `DEPLOY_KNOWN_HOSTS` (output of `ssh-keyscan <server IP>`). Then delete the local `deploy_key` files.
5. Push (or run the workflow manually) to deploy.

**PocketBase admin UI**: `ssh -L 8090:127.0.0.1:8090 ubuntu@<server>`, then open http://localhost:8090/_/. The superuser is always reset to the `.env` credentials on container start.

**Backups**: in the admin UI under Settings → Backups, enable auto backups (e.g. `0 3 * * *`, keep 7) and set S3 storage to an off-server bucket (Cloudflare R2: free 10 GB and no egress fees, so restores cost nothing; Backblaze B2 also works). Backups that stay on the VPS die with it. To restore, use the same page, or stop the stack and unzip a backup into `pb_data/`.

**Daily sync**: `setup.sh` installs `deploy/pct-sync.timer`, which calls `/api/cron/sync` at 00:00 UTC through Caddy with `CRON_SECRET`. Check it with `systemctl list-timers pct-sync.timer` and `journalctl -u pct-sync`; run it now with `sudo systemctl start pct-sync`. If you edit the unit files, re-run `setup.sh` (it copies them into `/etc/systemd/system`).

## Notes

Work happens on `v2` because Vercel still auto-deploys `main` until cutover. After cutover, merge `v2` into `main`, remove `v2` from the deploy workflow, and delete the Vercel project (and `vercel.json`).

## Shoutouts
This project would not have happended without the reddit user r/Fickle_Bed8196 [post](https://www.reddit.com/r/PacificCrestTrail/comments/1r24p0x) or work on [his app](https://www.reddit.com/r/PacificCrestTrail/comments/1r24p0x).

[Derek Carr's](https://www.dcarr.com/) 2025 PCT GPX file also made my job much easier 
