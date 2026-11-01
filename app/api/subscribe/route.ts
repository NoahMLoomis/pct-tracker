import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
	deleteWhere,
	firstOrNull,
	getPb,
	isUniqueViolation,
} from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const POST = withLogging(async (request: NextRequest) => {
	const body = await request.json();
	const { slug, email } = body;

	if (!slug || !email) {
		return NextResponse.json(
			{ error: "Missing required fields." },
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

	const pb = await getPb();

	const user = await firstOrNull(
		pb,
		"users",
		pb.filter("slug = {:slug}", { slug }),
		{ fields: "id" },
	);

	if (!user) {
		return NextResponse.json({ error: "Tracker not found." }, { status: 404 });
	}

	// Idempotent if already subscribed: the (user_id, email) unique index
	// rejects the duplicate and the existing subscription is kept as-is.
	const ok = await pb
		.collection("subscriptions")
		.create({
			user_id: user.id,
			email: email.toLowerCase(),
			unsubscribe_token: randomBytes(32).toString("hex"),
			created_at: new Date().toISOString(),
		})
		.then(
			() => true,
			(err) => isUniqueViolation(err),
		);

	if (!ok) {
		return NextResponse.json(
			{ error: "Failed to subscribe." },
			{ status: 500 },
		);
	}

	return NextResponse.json({ ok: true });
});

export const DELETE = withLogging(async (request: NextRequest) => {
	const token = request.nextUrl.searchParams.get("token");

	if (!token) {
		return NextResponse.json({ error: "Missing token." }, { status: 400 });
	}

	const pb = await getPb();

	const ok = await deleteWhere(
		pb,
		"subscriptions",
		pb.filter("unsubscribe_token = {:token}", { token }),
	).then(
		() => true,
		() => false,
	);

	if (!ok) {
		return NextResponse.json(
			{ error: "Failed to unsubscribe." },
			{ status: 500 },
		);
	}

	return NextResponse.json({ ok: true });
});
