import { type NextRequest, NextResponse } from "next/server";
import { getPb } from "@/lib/pocketbase/server";
import { syncUser } from "@/lib/sync";
import { withLogging } from "@/lib/with-logging";

export const GET = withLogging(async (request: NextRequest) => {
	const authHeader = request.headers.get("authorization");
	if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const pb = await getPb();

	// Only sync users that have a Strava connection (unset ids are stored as 0)
	const stravaUsers = await pb.collection("users").getFullList({
		filter: "strava_athlete_id != 0",
		fields: "id",
	});

	if (!stravaUsers.length) {
		return NextResponse.json({ synced: 0 });
	}

	// Retry everyone every run, including users whose last sync ended in
	// error (token revoked / expired) — the cron only runs once a day, so
	// that cadence already keeps a permanently-broken token from being
	// retried more than once daily without needing extra backoff logic here.
	const results: { userId: string; added?: number; error?: string }[] = [];

	for (const user of stravaUsers) {
		try {
			const result = await syncUser(user.id);
			results.push({ userId: user.id, added: result.added });
		} catch (err) {
			results.push({
				userId: user.id,
				error: err instanceof Error ? err.message : "Unknown error",
			});
		}
		await new Promise((r) => setTimeout(r, 2000));
	}

	return NextResponse.json({ synced: results.length, results });
});
