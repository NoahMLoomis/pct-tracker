import { type NextRequest, NextResponse } from "next/server";
import { getFurthestPosition } from "@/lib/progress";
import { firstOrNull, getPb } from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const GET = withLogging(
	async (
		_request: NextRequest,
		{ params }: { params: Promise<{ slug: string }> },
	) => {
		const { slug } = await params;
		const pb = await getPb();

		const user = await firstOrNull(
			pb,
			"users",
			pb.filter("slug = {:slug}", { slug }),
			{ fields: "id, direction" },
		);

		if (!user) {
			return NextResponse.json({ error: "Not found" }, { status: 404 });
		}

		const direction = user.direction || "NOBO";

		// Furthest point reached from any source — Strava-synced activities or
		// manual trail_update posts, whichever is further along the trail.
		const furthest = await getFurthestPosition(pb, user.id, direction);

		if (!furthest) {
			return NextResponse.json({ lat: 0, lon: 0, ts: "", direction });
		}

		return NextResponse.json(
			{
				lat: furthest.lat,
				lon: furthest.lon,
				ts: furthest.ts || "",
				direction,
			},
			{
				headers: { "Cache-Control": "s-maxage=300, stale-while-revalidate=60" },
			},
		);
	},
);
