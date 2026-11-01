import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { getPb, photoPath, photoUrlForClient } from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

export const POST = withLogging(async (request: NextRequest) => {
	const session = await getSession();
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const formData = await request.formData();
	const file = formData.get("file") as File | null;
	if (!file) {
		return NextResponse.json({ error: "No file provided" }, { status: 400 });
	}
	if (!file.type.startsWith("image/")) {
		return NextResponse.json(
			{ error: "File must be an image" },
			{ status: 400 },
		);
	}

	const ext = file.type === "image/png" ? "png" : "jpg";

	const pb = await getPb();
	const form = new FormData();
	form.append("user_id", session.userId);
	form.append("file", file, `photo.${ext}`);

	try {
		const rec = await pb.collection("update_photos").create(form);
		return NextResponse.json({ url: photoUrlForClient(photoPath(rec)) });
	} catch (err) {
		const message = err instanceof Error ? err.message : "Upload failed";
		return NextResponse.json({ error: message }, { status: 500 });
	}
});
