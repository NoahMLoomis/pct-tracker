
## Roadmap

### v1 (2025 season)
- **Photo support** — Allow users to attach photos to updates~
- **Email notifications** — Let followers subscribe to a hiker's tracker and receive email updates when new trail updates are posted
- **NOBO/SOBO direction support** — Users can select hiking direction, map shows completed vs remaining sections
- **Trail updates with map pins** — Hikers can post journal entries with optional locations that appear as clickable pins
- **Browser geolocation for updates** — Location picker auto-detects the user's position
- **Static PCT trail display** — Replaced per-activity GPS rendering with a static GeoJSON trail line
- **Lightweight Strava sync** — Switched from full GPS streams to lightweight activity summaries


### v2 (2026 season)
- **dev environment** — done with the PocketBase migration: `pnpm run dev:all` (see README)
- **Improve strava activity filtering** - Currently I'm getting too many activities, I need to filter more by location to ensure it's an actual PCT activity  
- **LASH support**
- **Stack migration** - see ./hosting-migration-plan.md (steps 1–3 done, staging live on the VPS with R2 backups; cutover left)
- **strava api updates**


### v3
- **Multiple trail support** — Expand beyond the PCT to support other long-distance trails (AT, CDT, etc.)
