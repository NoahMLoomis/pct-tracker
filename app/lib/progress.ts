import { distAlongTrailM, snapToTrail } from "./pct-filter";
import type PocketBase from "pocketbase";
import { firstOrNull, isoDate } from "./pocketbase/server";

export interface FurthestPosition {
	lat: number;
	lon: number;
	distM: number;
	ts: string | null;
}

// Finds the furthest point a hiker has reached along the trail, considering
// both their Strava-derived latest_position and every manual trail_update
// with a location — whichever is furthest along wins, regardless of which
// source is more recent.
export async function getFurthestPosition(
	pb: PocketBase,
	userId: string,
	direction: "NOBO" | "SOBO",
): Promise<FurthestPosition | null> {
	const candidates: { lat: number; lon: number; ts: string | null }[] = [];

	const pos = await firstOrNull(
		pb,
		"latest_position",
		pb.filter("user_id = {:userId}", { userId }),
		{ fields: "lat, lon, activity_date" },
	);

	if (pos) {
		candidates.push({
			lat: pos.lat,
			lon: pos.lon,
			ts: isoDate(pos.activity_date),
		});
	}

	// Unset coordinates are stored as 0 (PocketBase has no null numbers).
	const updates = await pb.collection("trail_updates").getFullList({
		filter: pb.filter("user_id = {:userId} && lat != 0 && lon != 0", {
			userId,
		}),
		fields: "lat, lon, created_at",
	});

	for (const u of updates) {
		candidates.push({
			lat: u.lat as number,
			lon: u.lon as number,
			ts: isoDate(u.created_at),
		});
	}

	let best: FurthestPosition | null = null;

	for (const c of candidates) {
		const distM = distAlongTrailM(c.lat, c.lon, direction);
		if (!best || distM > best.distM) {
			const snapped = snapToTrail(c.lat, c.lon);
			best = { lat: snapped.lat, lon: snapped.lon, distM, ts: c.ts };
		}
	}

	return best;
}
