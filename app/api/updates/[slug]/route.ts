import { NextRequest, NextResponse } from "next/server";
import { firstOrNull, getPb, toTrailUpdate } from "@/lib/pocketbase/server";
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
			{ fields: "id" },
		);

		if (!user) {
			return NextResponse.json({ error: "Not found" }, { status: 404 });
		}

		const updates = await pb.collection("trail_updates").getFullList({
			filter: pb.filter("user_id = {:userId}", { userId: user.id }),
			sort: "-created_at",
		});

		return NextResponse.json(updates.map(toTrailUpdate), {
			headers: {
				"Cache-Control": "s-maxage=300, stale-while-revalidate=60",
			},
		});
	},
);
