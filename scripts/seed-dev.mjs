// `npm run seed`: loads synthetic demo data into the local PocketBase.
// Needs PocketBase running (`npm run dev:all`). Idempotent: demo users are
// deleted (cascading to their data) and recreated on every run.
//
//   demo         email login demo@example.com / password123, position-based
//                stats from trail updates (one with a photo)
//   demo-strava  Strava-style user with activity_stats + latest_position
//                (no tokens, so a cron sync will mark it as errored)
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import bcrypt from "bcryptjs";
import { connect } from "./lib/pb.mjs";

const DEMO_ID = "demo00000000001";
const STRAVA_ID = "demo00000000002";

const miles = JSON.parse(
	readFileSync(new URL("../public/pct-miles.geojson", import.meta.url)),
).features;
function atMile(mile) {
	const f = miles.find((m) => m.properties.mile >= mile) ?? miles.at(-1);
	const [lon, lat] = f.geometry.coordinates;
	return { lat, lon };
}

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const dateOnly = (iso) => iso.slice(0, 10);

// Minimal PNG encoder for a placeholder "photo" (sky-to-trail gradient).
function placeholderPng(w = 320, h = 240) {
	const crcTable = Array.from({ length: 256 }, (_, n) => {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c >>> 0;
	});
	const crc = (buf) => {
		let c = 0xffffffff;
		for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type, data) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length);
		const td = Buffer.concat([Buffer.from(type), data]);
		const c = Buffer.alloc(4);
		c.writeUInt32BE(crc(td));
		return Buffer.concat([len, td, c]);
	};
	const raw = Buffer.alloc((w * 3 + 1) * h);
	for (let y = 0; y < h; y++) {
		const t = y / h;
		const [r, g, b] =
			t < 0.6
				? [120 + 80 * t, 170 + 60 * t, 230]
				: [90 - 40 * t, 120 - 30 * t, 60];
		for (let x = 0; x < w; x++) {
			const o = y * (w * 3 + 1) + 1 + x * 3;
			raw[o] = r;
			raw[o + 1] = g;
			raw[o + 2] = b;
		}
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 2; // RGB
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk("IHDR", ihdr),
		chunk("IDAT", deflateSync(raw)),
		chunk("IEND", Buffer.alloc(0)),
	]);
}

const pb = await connect();

for (const id of [DEMO_ID, STRAVA_ID]) {
	await pb.collection("users").delete(id).catch(() => {});
}

const start = daysAgo(40);

await pb.collection("users").create({
	id: DEMO_ID,
	email: "demo@example.com",
	password_hash: await bcrypt.hash("password123", 12),
	display_name: "Demo Hiker",
	slug: "demo",
	hike_start_date: dateOnly(start),
	direction: "NOBO",
	created_at: start,
	updated_at: start,
});
await pb
	.collection("sync_state")
	.create({ user_id: DEMO_ID, status: "idle" });

const photo = new FormData();
photo.append("user_id", DEMO_ID);
photo.append("file", new Blob([placeholderPng()], { type: "image/png" }), "photo.png");
const photoRec = await pb.collection("update_photos").create(photo);

const updates = [
	{ mile: 0, days: 40, title: "Day 1 at the Southern Terminus", body: "Took the obligatory monument photo. Feet are fresh, pack is heavy." },
	{ mile: 110, days: 32, title: "Warner Springs", body: "Resupply and a much-needed shower.", photo: true },
	{ mile: 266, days: 24, title: "Big City Miles", body: "Cruising through the San Jacintos. Snow above 8,000'." },
	{ mile: 455, days: 12, title: "Halfway to Kennedy Meadows", body: "Heat is real. Night hiking through the desert." },
	{ mile: null, days: 3, title: "Zero day in town", body: "No location on this one — just resting." },
];
for (const u of updates) {
	await pb.collection("trail_updates").create({
		user_id: DEMO_ID,
		title: u.title,
		body: u.body,
		...(u.mile == null ? {} : atMile(u.mile)),
		photo_url: u.photo ? `/api/files/update_photos/${photoRec.id}/${photoRec.file}` : null,
		created_at: daysAgo(u.days),
	});
}

await pb.collection("users").create({
	id: STRAVA_ID,
	strava_athlete_id: 1,
	display_name: "Demo Strava Hiker",
	slug: "demo-strava",
	hike_start_date: dateOnly(start),
	direction: "NOBO",
	created_at: start,
	updated_at: start,
});
await pb.collection("sync_state").create({
	user_id: STRAVA_ID,
	status: "idle",
	last_sync_at: daysAgo(1),
});
for (let day = 0; day < 30; day++) {
	await pb.collection("activity_stats").create({
		user_id: STRAVA_ID,
		strava_id: 1_000_000 + day,
		name: `PCT Day ${day + 1}`,
		start_date: daysAgo(40 - day),
		distance_m: (16 + (day % 7)) * 1609.34,
		moving_time_s: 8 * 3600 + (day % 5) * 900,
		elevation_gain_m: 900 + (day % 4) * 250,
		activity_type: "Hike",
	});
}
await pb.collection("latest_position").create({
	user_id: STRAVA_ID,
	...atMile(560),
	activity_date: daysAgo(11),
	updated_at: daysAgo(1),
});

console.log(
	"Seeded: /tracker/demo (login demo@example.com / password123) and /tracker/demo-strava",
);
