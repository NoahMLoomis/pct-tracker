import { type NextRequest, NextResponse } from "next/server";
import type PocketBase from "pocketbase";
import { sendEmails } from "@/lib/email";
import { logger } from "@/lib/logger";
import { getSession } from "@/lib/session";
import type { TrailUpdate } from "@/lib/types";
import {
	firstOrNull,
	getPb,
	photoRecordIdFromUrl,
	photoUrlForStorage,
	toTrailUpdate,
} from "@/lib/pocketbase/server";
import { withLogging } from "@/lib/with-logging";

// Deletes the update_photos record (and its file) behind a photo URL, but
// only if it belongs to this user.
async function removePhoto(pb: PocketBase, userId: string, url: string) {
	const id = photoRecordIdFromUrl(url);
	if (!id) return;
	const photo = await firstOrNull(
		pb,
		"update_photos",
		pb.filter("id = {:id} && user_id = {:userId}", { id, userId }),
		{ fields: "id" },
	);
	if (photo) await pb.collection("update_photos").delete(photo.id);
}

async function notifySubscribers(
	pb: PocketBase,
	userId: string,
	update: { title: string; body: string; created_at: string },
) {
	const [user, subs] = await Promise.all([
		pb
			.collection("users")
			.getOne(userId, { fields: "display_name, slug" })
			.catch(() => null),
		pb.collection("subscriptions").getFullList({
			filter: pb.filter("user_id = {:userId}", { userId }),
			fields: "email, unsubscribe_token",
		}),
	]);

	if (!user || subs.length === 0) return;

	const date = new Date(update.created_at).toLocaleDateString(undefined, {
		year: "numeric",
		month: "long",
		day: "numeric",
	});

	const updateUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/tracker/${user.slug}/updates`;

	await sendEmails(
		subs.map((sub) => {
			const unsubscribeUrl = `${process.env.NEXT_PUBLIC_BASE_URL}/unsubscribe?token=${sub.unsubscribe_token}`;
			return {
				to: sub.email,
				subject: `New update for ${user.display_name}'s PCT journey`,
				html: `
					<p><strong>${date}</strong></p>
					<h2>${update.title}</h2>
					<p style="white-space: pre-wrap">${update.body}</p>
					<p><a href="${updateUrl}">See update</a></p>
					<hr />
					<p style="font-size: 12px; color: #888;">
						You're receiving this because you subscribed to ${user.display_name}'s PCT tracker.
						<a href="${unsubscribeUrl}">Unsubscribe</a>
					</p>
				`,
			};
		}),
	);
}

export const POST = withLogging(async (request: NextRequest) => {
	const session = await getSession();
	if (!session) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const body = await request.json();
	const pb = await getPb();
	const userId = session.userId;
	const ownUpdate = (id: string) =>
		pb.filter("id = {:id} && user_id = {:userId}", { id, userId });

	if (body.action === "create") {
		if (!body.title?.trim() || !body.body?.trim()) {
			return NextResponse.json(
				{ error: "Title and body are required" },
				{ status: 400 },
			);
		}
		if (body.body.trim().length > 500) {
			return NextResponse.json(
				{ error: "Body must be 500 characters or less" },
				{ status: 400 },
			);
		}

		let data: TrailUpdate;
		try {
			const rec = await pb.collection("trail_updates").create({
				user_id: userId,
				title: body.title.trim(),
				body: body.body.trim(),
				lat: body.lat ?? null,
				lon: body.lon ?? null,
				photo_url: photoUrlForStorage(body.photo_url),
				created_at: new Date().toISOString(),
			});
			data = toTrailUpdate(rec);
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			return NextResponse.json({ error: message }, { status: 500 });
		}

		// Await before responding — fire-and-forget is killed early on Vercel serverless
		await notifySubscribers(pb, userId, data).catch((err) =>
			logger.error("notify subscribers failed", {
				userId,
				trailUpdateId: data.id,
				error: err instanceof Error ? err.message : String(err),
				stack: err instanceof Error ? err.stack : undefined,
			}),
		);

		return NextResponse.json(data);
	}

	if (body.action === "update") {
		if (!body.id) {
			return NextResponse.json(
				{ error: "Update ID is required" },
				{ status: 400 },
			);
		}
		if (!body.title?.trim() || !body.body?.trim()) {
			return NextResponse.json(
				{ error: "Title and body are required" },
				{ status: 400 },
			);
		}
		if (body.body.trim().length > 500) {
			return NextResponse.json(
				{ error: "Body must be 500 characters or less" },
				{ status: 400 },
			);
		}

		// Fetch old photo_url so we can clean up storage if it changed
		const existing = await firstOrNull(
			pb,
			"trail_updates",
			ownUpdate(body.id),
			{
				fields: "id, photo_url",
			},
		);

		// An id that isn't this user's is a silent no-op, as before.
		if (existing) {
			const newPhoto = photoUrlForStorage(body.photo_url);
			try {
				await pb.collection("trail_updates").update(existing.id, {
					title: body.title.trim(),
					body: body.body.trim(),
					lat: body.lat ?? null,
					lon: body.lon ?? null,
					photo_url: newPhoto,
				});
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				return NextResponse.json({ error: message }, { status: 500 });
			}

			// Delete old photo from storage if it was replaced or removed
			if (existing.photo_url && existing.photo_url !== newPhoto) {
				await removePhoto(pb, userId, existing.photo_url);
			}
		}

		return NextResponse.json({ ok: true });
	}

	if (body.action === "delete") {
		if (!body.id) {
			return NextResponse.json(
				{ error: "Update ID is required" },
				{ status: 400 },
			);
		}

		// Fetch photo_url before deleting so we can clean up storage
		const existing = await firstOrNull(
			pb,
			"trail_updates",
			ownUpdate(body.id),
			{
				fields: "id, photo_url",
			},
		);

		if (existing) {
			try {
				await pb.collection("trail_updates").delete(existing.id);
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err);
				return NextResponse.json({ error: message }, { status: 500 });
			}

			if (existing.photo_url) {
				await removePhoto(pb, userId, existing.photo_url);
			}
		}

		return NextResponse.json({ ok: true });
	}

	return NextResponse.json({ error: "Invalid action" }, { status: 400 });
});
