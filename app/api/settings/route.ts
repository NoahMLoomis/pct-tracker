import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { firstOrNull, getPb } from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const POST = withLogging(async (request: NextRequest) => {
	const session = await getSession();
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const body = await request.json();
	const pb = await getPb();

	const updates: Record<string, unknown> = {
		updated_at: new Date().toISOString(),
	};

	if (
		typeof body.hike_start_date !== "string" ||
		!body.hike_start_date.trim()
	) {
		return NextResponse.json(
			{ error: "Hike start date is required" },
			{ status: 400 },
		);
	}
	updates.hike_start_date = body.hike_start_date;

	if (body.hike_end_date !== undefined) {
		updates.hike_end_date = body.hike_end_date;
	}
	if (body.direction === "NOBO" || body.direction === "SOBO") {
		updates.direction = body.direction;
	}
	if (body.lighterpack_url !== undefined) {
		updates.lighterpack_url = body.lighterpack_url;
	}

	if (body.slug !== undefined) {
		const slug = String(body.slug).trim().toLowerCase();
		if (!/^[a-z0-9-]{3,30}$/.test(slug)) {
			return NextResponse.json(
				{
					error:
						"Slug must be 3–30 characters: lowercase letters, numbers, and hyphens only.",
				},
				{ status: 400 },
			);
		}
		const existing = await firstOrNull(
			pb,
			"users",
			pb.filter("slug = {:slug} && id != {:id}", {
				slug,
				id: session.userId,
			}),
			{ fields: "id" },
		);
		if (existing) {
			return NextResponse.json(
				{ error: "That slug is already taken." },
				{ status: 409 },
			);
		}
		updates.slug = slug;
	}

	const saved = await pb
		.collection("users")
		.update(session.userId, updates)
		.catch(() => null);

	if (!saved) {
		return NextResponse.json({ error: "Save failed." }, { status: 500 });
	}

	return NextResponse.json({ ok: true });
});
