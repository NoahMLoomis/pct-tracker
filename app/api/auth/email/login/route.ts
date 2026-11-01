import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { firstOrNull, getPb } from "@/lib/pocketbase/server";
import { createSession, sessionCookieOptions } from "@/lib/session";
import { withLogging } from "@/lib/with-logging";

export const POST = withLogging(async (request: NextRequest) => {
	const body = await request.json();
	const { email, password } = body;

	if (!email || !password) {
		return NextResponse.json(
			{ error: "Email and password are required." },
			{ status: 400 },
		);
	}

	const pb = await getPb();

	const user = await firstOrNull(
		pb,
		"users",
		pb.filter("email = {:email}", { email: email.toLowerCase() }),
		{ fields: "id, password_hash" },
	);

	if (!user || !user.password_hash) {
		return NextResponse.json(
			{ error: "Invalid email or password." },
			{ status: 401 },
		);
	}

	const valid = await bcrypt.compare(password, user.password_hash);
	if (!valid) {
		return NextResponse.json(
			{ error: "Invalid email or password." },
			{ status: 401 },
		);
	}

	const token = await createSession(user.id);
	const response = NextResponse.json({ ok: true });
	response.cookies.set(sessionCookieOptions(token));
	return response;
});
