import { type NextRequest, NextResponse } from "next/server";
import { getFurthestPosition } from "@/lib/progress";
import {
	firstOrNull,
	getPb,
	isoDate,
	toUser,
} from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const GET = withLogging(
	async (
		_request: NextRequest,
		{ params }: { params: Promise<{ slug: string }> },
	) => {
		const { slug } = await params;
		const pb = await getPb();

		const record = await firstOrNull(
			pb,
			"users",
			pb.filter("slug = {:slug}", { slug }),
		);

		if (!record) {
			return NextResponse.json({ error: "Not found" }, { status: 404 });
		}
		const user = toUser(record);

		const direction = (user.direction as "NOBO" | "SOBO") || "NOBO";

		// Strava users: compute stats from synced activities
		if (user.strava_athlete_id != null) {
			const activities = await pb.collection("activity_stats").getFullList({
				filter: pb.filter("user_id = {:userId}", { userId: user.id }),
				fields: "start_date, distance_m, moving_time_s, elevation_gain_m",
				sort: "start_date",
			});

			const rows = activities.map((a) => ({
				start_date: isoDate(a.start_date) ?? "",
				distance_m: a.distance_m as number,
				moving_time_s: a.moving_time_s as number,
				elevation_gain_m: a.elevation_gain_m as number,
			}));

			let totalDistanceM = 0;
			let totalMovingTimeS = 0;
			let totalElevationGainM = 0;
			let firstDate: string | null = null;
			let lastDate: string | null = null;

			for (const r of rows) {
				totalDistanceM += r.distance_m || 0;
				totalMovingTimeS += r.moving_time_s || 0;
				totalElevationGainM += r.elevation_gain_m || 0;
				if (!firstDate) firstDate = r.start_date;
				lastDate = r.start_date;
			}

			// Furthest position along trail (Strava activities or manual posts,
			// whichever is further). Strava sync can stall (token expiry, an
			// outage, etc.) while a hiker keeps posting manual updates, so the
			// summed odometer distance above can under-report real progress —
			// never show a "Total Distance" behind the furthest known position.
			const furthest = await getFurthestPosition(pb, user.id, direction);
			const positionM = furthest?.distM ?? null;

			return NextResponse.json(
				{
					totalDistanceM: Math.max(totalDistanceM, positionM ?? 0),
					totalMovingTimeS,
					totalElevationGainM,
					activityCount: rows.length,
					firstDate,
					lastDate,
					daysOnTrail: null,
					statsSource: "strava",
					activities: rows,
					positionM,
				},
				{
					headers: {
						"Cache-Control": "s-maxage=300, stale-while-revalidate=60",
					},
				},
			);
		}

		// Non-Strava users: estimate stats from the furthest posted location
		const furthest = await getFurthestPosition(pb, user.id, direction);

		const latestUpdate = await firstOrNull(
			pb,
			"trail_updates",
			pb.filter("user_id = {:userId}", { userId: user.id }),
			{ fields: "created_at", sort: "-created_at" },
		);

		const today = new Date().toISOString().slice(0, 10);
		const startDate = user.hike_start_date;
		const inactivityCap = latestUpdate?.created_at
			? (latestUpdate.created_at as string).slice(0, 10)
			: startDate;
		const activeThrough = user.hike_end_date ?? inactivityCap;
		const endDate =
			activeThrough && activeThrough < today ? activeThrough : today;
		const daysOnTrail = startDate
			? Math.max(
					1,
					Math.floor(
						(new Date(endDate).getTime() - new Date(startDate).getTime()) /
							86400000,
					),
				)
			: null;

		if (!furthest) {
			return NextResponse.json(
				{
					totalDistanceM: 0,
					totalMovingTimeS: 0,
					totalElevationGainM: 0,
					activityCount: 0,
					firstDate: startDate || null,
					lastDate: today,
					daysOnTrail,
					statsSource: "position",
					activities: [],
					positionM: null,
				},
				{
					headers: {
						"Cache-Control": "s-maxage=300, stale-while-revalidate=60",
					},
				},
			);
		}

		return NextResponse.json(
			{
				totalDistanceM: furthest.distM,
				totalMovingTimeS: 0,
				totalElevationGainM: 0,
				activityCount: 0,
				firstDate: startDate || null,
				lastDate: today,
				daysOnTrail,
				statsSource: "position",
				activities: [],
				positionM: furthest.distM,
			},
			{
				headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=60" },
			},
		);
	},
);
