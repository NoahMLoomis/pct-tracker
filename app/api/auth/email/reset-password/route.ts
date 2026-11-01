import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { firstOrNull, getPb, isoDate } from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const POST = withLogging(async (request: NextRequest) => {
	const body = await request.json();
	const { token, newPassword } = body;

	if (!token || !newPassword) {
		return NextResponse.json(
			{ error: "Token and new password are required." },
			{ status: 400 },
		);
	}

	if (newPassword.length < 8) {
		return NextResponse.json(
			{ error: "Password must be at least 8 characters." },
			{ status: 400 },
		);
	}

	const tokenHash = createHash("sha256").update(token).digest("hex");
	const pb = await getPb();

	const resetToken = await firstOrNull(
		pb,
		"password_reset_tokens",
		pb.filter("token_hash = {:tokenHash}", { tokenHash }),
		{ fields: "id, user_id, expires_at, used_at" },
	);

	if (!resetToken) {
		return NextResponse.json(
			{ error: "Invalid or expired reset link." },
			{ status: 400 },
		);
	}

	if (resetToken.used_at) {
		return NextResponse.json(
			{ error: "This reset link has already been used." },
			{ status: 400 },
		);
	}

	if (new Date(isoDate(resetToken.expires_at) ?? 0) < new Date()) {
		return NextResponse.json(
			{ error: "This reset link has expired. Please request a new one." },
			{ status: 400 },
		);
	}

	const passwordHash = await bcrypt.hash(newPassword, 12);

	await Promise.all([
		pb
			.collection("users")
			.update(resetToken.user_id, { password_hash: passwordHash }),
		pb
			.collection("password_reset_tokens")
			.update(resetToken.id, { used_at: new Date().toISOString() }),
	]);

	return NextResponse.json({ ok: true });
});
