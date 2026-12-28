import { jwtVerify } from "jose";
import { type NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { firstOrNull, getPb, upsertBy } from "@/lib/pocketbase/server";
import { createSession, sessionCookieOptions } from "@/lib/session";
import { withLogging } from "@/lib/with-logging";

const SECRET = new TextEncoder().encode(
	process.env.SESSION_SECRET || "dev-secret-change-me",
);

function slugify(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

export const GET = withLogging(async (request: NextRequest) => {
	const code = request.nextUrl.searchParams.get("code");
	const stateParam = request.nextUrl.searchParams.get("state");

	if (!code) {
		return NextResponse.redirect(
			new URL("/", process.env.NEXT_PUBLIC_BASE_URL),
		);
	}

	const tokenRes = await fetch("https://www.strava.com/oauth/token", {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: process.env.STRAVA_CLIENT_ID!,
			client_secret: process.env.STRAVA_CLIENT_SECRET!,
			code,
			grant_type: "authorization_code",
		}),
	});

	if (!tokenRes.ok) {
		return NextResponse.json(
			{ error: "Token exchange failed" },
			{ status: 500 },
		);
	}

	const tok = await tokenRes.json();
	const athlete = tok.athlete;
	const pb = await getPb();
	const byAthlete = pb.filter("strava_athlete_id = {:id}", { id: athlete.id });

	// Check if this is a link flow (logged-in user linking Strava to their account)
	if (stateParam) {
		try {
			const { payload } = await jwtVerify(stateParam, SECRET);
			const state = payload as unknown as { type: string; userId: string };

			if (state.type === "link" && state.userId) {
				// Ensure this Strava account isn't already claimed
				const claimed = await firstOrNull(pb, "users", byAthlete, {
					fields: "id",
				});

				if (claimed && claimed.id !== state.userId) {
					return NextResponse.redirect(
						new URL(
							"/dashboard?error=strava_already_linked",
							process.env.NEXT_PUBLIC_BASE_URL,
						),
					);
				}

				await pb.collection("users").update(state.userId, {
					strava_athlete_id: athlete.id,
					strava_access_token: tok.access_token,
					strava_refresh_token: tok.refresh_token,
					strava_token_expires_at: new Date(
						tok.expires_at * 1000,
					).toISOString(),
					updated_at: new Date().toISOString(),
				});

				// Ensure sync_state row exists and clear any prior error, so a
				// user stuck in "error" (e.g. revoked token) is picked up by the
				// cron job again after relinking.
				await upsertBy(
					pb,
					"sync_state",
					pb.filter("user_id = {:userId}", { userId: state.userId }),
					{ user_id: state.userId, status: "idle", error_message: null },
				);

				return NextResponse.redirect(
					new URL("/dashboard", process.env.NEXT_PUBLIC_BASE_URL),
				);
			}
		} catch {
			// Invalid/expired state — fall through to normal login flow
		}
	}

	// Normal Strava login flow
	const displayName =
		`${athlete.firstname || ""} ${athlete.lastname || ""}`.trim() || "Hiker";
	const baseSlug = slugify(displayName);

	const existingUser = await firstOrNull(pb, "users", byAthlete, {
		fields: "id, slug",
	});

	let userId: string;

	if (existingUser) {
		await pb.collection("users").update(existingUser.id, {
			strava_access_token: tok.access_token,
			strava_refresh_token: tok.refresh_token,
			strava_token_expires_at: new Date(tok.expires_at * 1000).toISOString(),
			display_name: displayName,
			updated_at: new Date().toISOString(),
		});

		// Reset sync_state so the cron picks this user up again
		await upsertBy(
			pb,
			"sync_state",
			pb.filter("user_id = {:userId}", { userId: existingUser.id }),
			{ user_id: existingUser.id, status: "idle", error_message: null },
		);

		userId = existingUser.id;
	} else {
		let slug = baseSlug;
		let attempt = 0;
		while (true) {
			const conflict = await firstOrNull(
				pb,
				"users",
				pb.filter("slug = {:slug}", { slug }),
				{ fields: "id" },
			);

			if (!conflict) break;
			attempt++;
			slug = `${baseSlug}-${attempt}`;
		}

		const now = new Date().toISOString();
		let newUser: { id: string } | null = null;
		let error: string | undefined;
		try {
			newUser = await pb.collection("users").create(
				{
					strava_athlete_id: athlete.id,
					display_name: displayName,
					slug,
					hike_start_date: now.slice(0, 10),
					direction: "NOBO",
					strava_access_token: tok.access_token,
					strava_refresh_token: tok.refresh_token,
					strava_token_expires_at: new Date(
						tok.expires_at * 1000,
					).toISOString(),
					created_at: now,
					updated_at: now,
				},
				{ fields: "id" },
			);
		} catch (err) {
			error = err instanceof Error ? err.message : String(err);
		}

		if (error || !newUser) {
			logger.error("strava user creation failed", {
				stravaAthleteId: athlete.id,
				displayName,
				slug,
				error,
			});
			return NextResponse.json(
				{ error: "Failed to create user" },
				{ status: 500 },
			);
		}

		userId = newUser.id;
		await pb
			.collection("sync_state")
			.create({ user_id: userId, status: "idle" });
	}

	const token = await createSession(userId);
	const response = NextResponse.redirect(
		new URL("/dashboard", process.env.NEXT_PUBLIC_BASE_URL),
	);
	response.cookies.set(sessionCookieOptions(token));

	return response;
});
