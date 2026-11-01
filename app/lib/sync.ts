import { logger } from "./logger";
import { distAlongTrailM, isNearPct, snapToTrail } from "./pct-filter";
import { fetchActivities, refreshAccessToken } from "./strava";
import {
	deleteWhere,
	firstOrNull,
	getPb,
	upsertBy,
} from "./pocketbase/server";

export async function syncUser(
	userId: string,
): Promise<{ added: number; skipped: number }> {
	const pb = await getPb();
	const startedAt = Date.now();
	const userFilter = pb.filter("user_id = {:userId}", { userId });

	async function setSyncState(
		stage: "syncing" | "idle" | "error",
		errorMessage: string | null,
	) {
		try {
			await upsertBy(pb, "sync_state", userFilter, {
				user_id: userId,
				status: stage,
				last_sync_at: new Date().toISOString(),
				error_message: errorMessage,
			});
			logger.info("sync_state upsert succeeded", { userId, status: stage });
		} catch (err) {
			logger.error("sync_state upsert failed", {
				userId,
				stage,
				error: err instanceof Error ? err.message : String(err),
			});
		}
	}

	logger.info("sync start", { userId });

	await setSyncState("syncing", null);

	try {
		const user = await firstOrNull(
			pb,
			"users",
			pb.filter("id = {:userId}", { userId }),
			{ fields: "hike_start_date, hike_end_date, direction" },
		);

		let after: number | undefined;
		let before: number | undefined;

		if (user?.hike_start_date) {
			const start = new Date(user.hike_start_date);
			after = Math.floor(start.getTime() / 1000);

			if (user.hike_end_date) {
				before = Math.floor(new Date(user.hike_end_date).getTime() / 1000);
			} else {
				const end = new Date(start);
				end.setMonth(end.getMonth() + 6);
				before = Math.floor(end.getTime() / 1000);
			}
		}

		if (after != null) {
			await deleteWhere(
				pb,
				"activity_stats",
				pb.filter("user_id = {:userId} && start_date < {:after}", {
					userId,
					after: new Date(after * 1000),
				}),
			);
		}
		if (before != null) {
			await deleteWhere(
				pb,
				"activity_stats",
				pb.filter("user_id = {:userId} && start_date > {:before}", {
					userId,
					before: new Date(before * 1000),
				}),
			);
		}

		const accessToken = await refreshAccessToken(userId);
		const activities = await fetchActivities(accessToken, after, before);

		logger.info("sync fetched activities", {
			userId,
			count: activities.length,
			windowStart: after ? new Date(after * 1000).toISOString() : null,
			windowEnd: before ? new Date(before * 1000).toISOString() : null,
			fetchMs: Date.now() - startedAt,
		});

		const existing = await pb.collection("activity_stats").getFullList({
			filter: userFilter,
			fields: "strava_id",
		});

		const existingIds = new Set(existing.map((e) => e.strava_id));

		let added = 0;
		let skipped = 0;
		let addedDistanceM = 0;
		let addedElevationM = 0;

		for (const act of activities) {
			if (existingIds.has(act.id)) {
				skipped++;
				continue;
			}

			if (act.start_latlng && act.start_latlng.length === 2) {
				if (!isNearPct(act.start_latlng[0], act.start_latlng[1])) {
					skipped++;
					continue;
				}
			}

			await upsertBy(
				pb,
				"activity_stats",
				pb.filter("user_id = {:userId} && strava_id = {:stravaId}", {
					userId,
					stravaId: act.id,
				}),
				{
					user_id: userId,
					strava_id: act.id,
					name: act.name,
					start_date: act.start_date,
					distance_m: act.distance || 0,
					moving_time_s: act.moving_time || 0,
					elevation_gain_m: act.total_elevation_gain || 0,
					activity_type: act.sport_type,
				},
			);

			added++;
			addedDistanceM += act.distance || 0;
			addedElevationM += act.total_elevation_gain || 0;
		}

		// Pick the activity that's furthest along the trail, not the most
		// recent one — a short local/recovery activity synced after a big
		// push shouldn't drag the tracked position backwards.
		const direction = (user?.direction as "NOBO" | "SOBO") || "NOBO";
		let furthest: {
			lat: number;
			lon: number;
			date: string;
			distM: number;
		} | null = null;
		for (const act of activities) {
			if (!act.end_latlng || act.end_latlng.length !== 2) continue;
			if (!isNearPct(act.end_latlng[0], act.end_latlng[1])) continue;
			const distM = distAlongTrailM(
				act.end_latlng[0],
				act.end_latlng[1],
				direction,
			);
			if (!furthest || distM > furthest.distM) {
				const snapped = snapToTrail(act.end_latlng[0], act.end_latlng[1]);
				furthest = {
					lat: snapped.lat,
					lon: snapped.lon,
					date: act.start_date,
					distM,
				};
			}
		}
		if (furthest) {
			await upsertBy(pb, "latest_position", userFilter, {
				user_id: userId,
				lat: furthest.lat,
				lon: furthest.lon,
				activity_date: furthest.date,
				updated_at: new Date().toISOString(),
			});
		}

		await setSyncState("idle", null);

		logger.info("sync complete", {
			userId,
			added,
			skipped,
			addedDistanceM: Math.round(addedDistanceM),
			addedElevationM: Math.round(addedElevationM),
			furthestActivityDate: furthest?.date ?? null,
			durationMs: Date.now() - startedAt,
		});
		return { added, skipped };
	} catch (err) {
		const errorMessage = err instanceof Error ? err.message : String(err);
		logger.error("sync failed", {
			userId,
			error: errorMessage,
			stack: err instanceof Error ? err.stack : undefined,
			durationMs: Date.now() - startedAt,
		});
		await setSyncState("error", errorMessage);
		throw err;
	}
}
