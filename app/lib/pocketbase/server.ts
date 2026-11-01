import PocketBase, {
	ClientResponseError,
	type RecordModel,
	type RecordListOptions,
} from "pocketbase";
import type { TrailUpdate, User } from "../types";

// Server-side PocketBase client, authenticated as a superuser. Every
// collection is superuser-only, so this must never be used in client code.

let client: PocketBase | null = null;
let authing: Promise<unknown> | null = null;

export async function getPb(): Promise<PocketBase> {
	if (!client) {
		client = new PocketBase(process.env.POCKETBASE_URL);
		// Concurrent requests (e.g. Promise.all) would otherwise cancel each other.
		client.autoCancellation(false);
		client.beforeSend = (url, options) => {
			options.cache = "no-store";
			return { url, options };
		};
	}
	if (!client.authStore.isValid) {
		authing ??= client
			.collection("_superusers")
			.authWithPassword(
				process.env.POCKETBASE_SUPERUSER_EMAIL!,
				process.env.POCKETBASE_SUPERUSER_PASSWORD!,
			)
			.finally(() => {
				authing = null;
			});
		await authing;
	}
	return client;
}

export function isNotFound(err: unknown): boolean {
	return err instanceof ClientResponseError && err.status === 404;
}

export function isUniqueViolation(err: unknown): boolean {
	if (!(err instanceof ClientResponseError) || err.status !== 400) return false;
	const data = (err.response?.data ?? {}) as Record<string, { code?: string }>;
	return Object.values(data).some((f) => f?.code === "validation_not_unique");
}

// Replaces supabase's `.single()` / `.maybeSingle()`: null when nothing matches.
export async function firstOrNull(
	pb: PocketBase,
	collection: string,
	filter: string,
	options?: RecordListOptions,
): Promise<RecordModel | null> {
	try {
		return await pb.collection(collection).getFirstListItem(filter, options);
	} catch (err) {
		if (isNotFound(err)) return null;
		throw err;
	}
}

// PocketBase has no upsert — update the first match, otherwise create.
export async function upsertBy(
	pb: PocketBase,
	collection: string,
	filter: string,
	data: Record<string, unknown>,
): Promise<RecordModel> {
	const existing = await firstOrNull(pb, collection, filter, { fields: "id" });
	if (existing) return pb.collection(collection).update(existing.id, data);
	try {
		return await pb.collection(collection).create(data);
	} catch (err) {
		// Lost a race with a concurrent create — fall back to updating it.
		if (!isUniqueViolation(err)) throw err;
		const winner = await firstOrNull(pb, collection, filter, { fields: "id" });
		if (!winner) throw err;
		return pb.collection(collection).update(winner.id, data);
	}
}

export async function deleteWhere(
	pb: PocketBase,
	collection: string,
	filter: string,
): Promise<number> {
	const rows = await pb.collection(collection).getFullList({
		filter,
		fields: "id",
	});
	for (const row of rows) await pb.collection(collection).delete(row.id);
	return rows.length;
}

// --- Normalization -------------------------------------------------------
// PocketBase never stores null: unset text is "", numbers 0, dates "". Map
// them back to null so callers keep the same shapes as under Supabase.

export function nullable<T>(v: T): T | null {
	return v === "" || v === 0 || v === undefined ? null : v;
}

// "2026-04-01 12:00:00.123Z" -> "2026-04-01T12:00:00.123Z"
export function isoDate(v: unknown): string | null {
	if (typeof v !== "string" || v === "") return null;
	return v.replace(" ", "T");
}

export function toUser(r: RecordModel): User {
	return {
		id: r.id,
		strava_athlete_id: nullable(r.strava_athlete_id),
		email: nullable(r.email),
		display_name: r.display_name,
		slug: r.slug,
		hike_start_date: r.hike_start_date,
		hike_end_date: nullable(r.hike_end_date),
		direction: r.direction || "NOBO",
		lighterpack_url: nullable(r.lighterpack_url),
		strava_access_token: nullable(r.strava_access_token),
		strava_refresh_token: nullable(r.strava_refresh_token),
		strava_token_expires_at: isoDate(r.strava_token_expires_at),
		created_at: isoDate(r.created_at) ?? "",
		updated_at: isoDate(r.updated_at) ?? "",
	};
}

export function toTrailUpdate(r: RecordModel): TrailUpdate {
	return {
		id: r.id,
		user_id: r.user_id,
		title: r.title,
		body: r.body,
		lat: nullable(r.lat),
		lon: nullable(r.lon),
		photo_url: photoUrlForClient(r.photo_url),
		created_at: isoDate(r.created_at) ?? "",
	};
}

// --- Photos --------------------------------------------------------------
// trail_updates.photo_url stores the host-relative PocketBase file path so
// records survive a domain change; it's expanded to an absolute URL on read.

const PHOTO_PATH = "/api/files/update_photos/";

function publicBaseUrl(): string {
	return (
		process.env.NEXT_PUBLIC_POCKETBASE_URL ||
		process.env.POCKETBASE_URL ||
		""
	).replace(/\/$/, "");
}

export function photoPath(rec: RecordModel): string {
	return `${PHOTO_PATH}${rec.id}/${rec.file}`;
}

export function photoUrlForClient(stored: string | null | undefined) {
	if (!stored) return null;
	return stored.startsWith(PHOTO_PATH) ? publicBaseUrl() + stored : stored;
}

// Accepts whatever URL the client echoes back and stores it host-relative.
export function photoUrlForStorage(url: string | null | undefined) {
	if (!url) return null;
	const idx = url.indexOf(PHOTO_PATH);
	return idx === -1 ? url : url.slice(idx);
}

export function photoRecordIdFromUrl(url: string): string | null {
	const idx = url.indexOf(PHOTO_PATH);
	if (idx === -1) return null;
	return url.slice(idx + PHOTO_PATH.length).split("/")[0] || null;
}
