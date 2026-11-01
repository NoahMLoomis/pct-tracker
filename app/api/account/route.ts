import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/session";
import { getPb } from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const DELETE = withLogging(async (_req: NextRequest) => {
	const session = await getSession();
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const pb = await getPb();

	// Relations cascade: sync state, activities, updates, photos (and their
	// files), reset tokens and subscriptions are deleted along with the user.
	const deleted = await pb
		.collection("users")
		.delete(session.userId)
		.catch(() => false);

	if (!deleted) {
		return NextResponse.json(
			{ error: "Failed to delete account." },
			{ status: 500 },
		);
	}

	const cookieStore = await cookies();
	cookieStore.delete("pct_session");

	return NextResponse.json({ ok: true });
});
