// One-off copy of Supabase data (+ update photos) into PocketBase.
//
//   npm run migrate:supabase             full copy (production cutover)
//   npm run migrate:supabase -- --dev    scrubbed copy for local dev
//
// Reads Supabase through its REST API (read-only; never writes there) using
// SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, and writes to POCKETBASE_URL as
// the superuser from .env. Record ids are preserved. Safe to re-run: records
// that already exist in PocketBase are skipped.
//
// --dev scrubs data that must not leak into a dev copy:
//   - Strava access/refresh tokens are blanked. Refreshing them locally would
//     rotate production's tokens and break the production sync.
//   - Subscriber emails become sub-<n>@example.invalid.
import { connect, requireEnv } from "./lib/pb.mjs";

const DEV = process.argv.includes("--dev");
const [SUPABASE_URL, SUPABASE_KEY] = requireEnv(
	"SUPABASE_URL",
	"SUPABASE_SERVICE_ROLE_KEY",
);

async function fetchAll(table, order = "id") {
	const rows = [];
	const pageSize = 1000;
	for (let offset = 0; ; offset += pageSize) {
		const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&order=${order}&limit=${pageSize}&offset=${offset}`;
		const res = await fetch(url, {
			headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
		});
		if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
		const page = await res.json();
		rows.push(...page);
		if (page.length < pageSize) return rows;
	}
}

// Supabase timestamps carry microseconds/offsets; hand PocketBase plain ISO.
const ts = (v) => (v ? new Date(v).toISOString() : null);

const pb = await connect();
console.log(
	`Copying ${SUPABASE_URL} → ${pb.baseURL}${DEV ? " (dev: scrubbing tokens + subscriber emails)" : ""}\n`,
);

const summary = [];
let knownUsers = new Set();

async function copy(table, collection, map, { order = "id", idOf = (r) => r.id } = {}) {
	const rows = await fetchAll(table, order);
	const existing = new Set(
		(await pb.collection(collection).getFullList({ fields: "id", batch: 1000 })).map((r) => r.id),
	);
	let created = 0;
	let skipped = 0;
	let orphaned = 0;
	let failed = 0;
	for (const [i, row] of rows.entries()) {
		const id = String(idOf(row));
		if (existing.has(id)) {
			skipped++;
			continue;
		}
		if ("user_id" in row && !knownUsers.has(row.user_id)) {
			orphaned++;
			continue;
		}
		try {
			await pb.collection(collection).create({ id, ...(await map(row, i)) });
			created++;
		} catch (err) {
			failed++;
			console.error(`  ${collection} ${id}: ${err.message}`, err.response?.data ?? "");
		}
	}
	const inPb = (await pb.collection(collection).getList(1, 1, { fields: "id" })).totalItems;
	summary.push({ collection, supabase: rows.length, created, skipped, orphaned, failed, inPocketbase: inPb });
	console.log(`${collection}: ${rows.length} rows → ${created} created, ${skipped} already there${orphaned ? `, ${orphaned} orphaned (no user)` : ""}${failed ? `, ${failed} FAILED` : ""}`);
}

await copy("users", "users", (u) => ({
	strava_athlete_id: u.strava_athlete_id,
	display_name: u.display_name,
	slug: u.slug,
	hike_start_date: u.hike_start_date,
	hike_end_date: u.hike_end_date,
	direction: u.direction || "NOBO",
	lighterpack_url: u.lighterpack_url,
	strava_access_token: DEV ? null : u.strava_access_token,
	strava_refresh_token: DEV ? null : u.strava_refresh_token,
	strava_token_expires_at: DEV ? null : ts(u.strava_token_expires_at),
	email: u.email,
	password_hash: u.password_hash,
	created_at: ts(u.created_at),
	updated_at: ts(u.updated_at),
}));
knownUsers = new Set(
	(await pb.collection("users").getFullList({ fields: "id", batch: 1000 })).map((r) => r.id),
);

// sync_state / latest_position are keyed by user_id in Postgres; reuse it as the record id.
await copy(
	"sync_state",
	"sync_state",
	(s) => ({
		user_id: s.user_id,
		status: s.status || "idle",
		last_sync_at: ts(s.last_sync_at),
		error_message: s.error_message,
	}),
	{ order: "user_id", idOf: (s) => s.user_id },
);

await copy("activity_stats", "activity_stats", (a) => ({
	user_id: a.user_id,
	strava_id: a.strava_id,
	name: a.name,
	start_date: ts(a.start_date),
	distance_m: a.distance_m,
	moving_time_s: a.moving_time_s,
	elevation_gain_m: a.elevation_gain_m,
	activity_type: a.activity_type,
}));

await copy(
	"latest_position",
	"latest_position",
	(p) => ({
		user_id: p.user_id,
		lat: p.lat,
		lon: p.lon,
		activity_date: ts(p.activity_date),
		updated_at: ts(p.updated_at),
	}),
	{ order: "user_id", idOf: (p) => p.user_id },
);

await copy("password_reset_tokens", "password_reset_tokens", (t) => ({
	user_id: t.user_id,
	token_hash: t.token_hash,
	expires_at: ts(t.expires_at),
	used_at: ts(t.used_at),
	created_at: ts(t.created_at),
}));

await copy("subscriptions", "subscriptions", (s, i) => ({
	user_id: s.user_id,
	email: DEV ? `sub-${i + 1}@example.invalid` : s.email,
	unsubscribe_token: s.unsubscribe_token,
	created_at: ts(s.created_at),
}));

await copy("logs", "logs", (l) => ({
	ts: ts(l.ts),
	level: l.level,
	msg: l.msg,
	fields: l.fields,
}));

// Photos: download each from Supabase Storage, store it as an update_photos
// record, and point photo_url at the host-relative PocketBase file path.
let photos = 0;
const photoFailures = [];
await copy("trail_updates", "trail_updates", async (u) => {
	let photoUrl = u.photo_url;
	if (photoUrl?.includes("/storage/v1/object/")) {
		try {
			const res = await fetch(photoUrl);
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const type = res.headers.get("content-type") || "image/jpeg";
			const name = photoUrl.split("/").pop() || "photo.jpg";
			const form = new FormData();
			form.append("user_id", u.user_id);
			form.append("file", new Blob([await res.arrayBuffer()], { type }), name);
			const rec = await pb.collection("update_photos").create(form);
			photoUrl = `/api/files/update_photos/${rec.id}/${rec.file}`;
			photos++;
		} catch (err) {
			// Keep the Supabase URL (still allowed by next.config.ts) and report it.
			photoFailures.push(`${u.id}: ${err.message} (${photoUrl})`);
		}
	}
	return {
		user_id: u.user_id,
		title: u.title,
		body: u.body,
		lat: u.lat,
		lon: u.lon,
		photo_url: photoUrl,
		created_at: ts(u.created_at),
	};
});

console.log(`\nPhotos copied: ${photos}`);
if (photoFailures.length) {
	console.log(`Photos that kept their Supabase URL (${photoFailures.length}):`);
	for (const f of photoFailures) console.log(`  ${f}`);
}
console.log();
console.table(summary);

const bad = summary.filter((s) => s.failed || s.supabase - s.orphaned > s.inPocketbase);
if (bad.length || photoFailures.length) {
	console.log("⚠ Some rows did not make it — see above.");
	process.exitCode = 1;
} else {
	console.log("✓ Every Supabase row is in PocketBase.");
}
