import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { firstOrNull, getPb } from "@/lib/pocketbase/server";
import { createSession, sessionCookieOptions } from "@/lib/session";
import { withLogging } from "@/lib/with-logging";

function slugify(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

export const POST = withLogging(async (request: NextRequest) => {
	const body = await request.json();
	const { email, password, displayName } = body;

	if (!email || !password || !displayName) {
		return NextResponse.json(
			{ error: "Email, password, and display name are required." },
			{ status: 400 },
		);
	}

	const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
	if (!emailRegex.test(email)) {
		return NextResponse.json(
			{ error: "Invalid email address." },
			{ status: 400 },
		);
	}

	if (password.length < 8) {
		return NextResponse.json(
			{ error: "Password must be at least 8 characters." },
			{ status: 400 },
		);
	}

	if (displayName.trim().length < 2) {
		return NextResponse.json(
			{ error: "Display name must be at least 2 characters." },
			{ status: 400 },
		);
	}

	const pb = await getPb();

	const existing = await firstOrNull(
		pb,
		"users",
		pb.filter("email = {:email}", { email: email.toLowerCase() }),
		{ fields: "id" },
	);

	if (existing) {
		return NextResponse.json(
			{ error: "An account with this email already exists." },
			{ status: 409 },
		);
	}

	const passwordHash = await bcrypt.hash(password, 12);

	const baseSlug = slugify(displayName.trim()) || "hiker";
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
	const newUser = await pb
		.collection("users")
		.create(
			{
				email: email.toLowerCase(),
				password_hash: passwordHash,
				display_name: displayName.trim(),
				slug,
				hike_start_date: now.slice(0, 10),
				direction: "NOBO",
				created_at: now,
				updated_at: now,
			},
			{ fields: "id" },
		)
		.catch(() => null);

	if (!newUser) {
		return NextResponse.json(
			{ error: "Failed to create account." },
			{ status: 500 },
		);
	}

	await pb
		.collection("sync_state")
		.create({ user_id: newUser.id, status: "idle" });

	const token = await createSession(newUser.id);
	const response = NextResponse.json({ ok: true });
	response.cookies.set(sessionCookieOptions(token));
	return response;
});
