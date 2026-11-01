/// <reference path="../pb_data/types.d.ts" />

// Initial schema, ported from supabase/migrations/*.sql.
//
// Every collection is superuser-only (all API rules null) — the Next.js server
// is the only client. Record ids accept the UUIDs carried over from Supabase,
// while new records get PocketBase's usual 15-char ids.
//
// PocketBase fields are never null: unset text is "", unset numbers are 0 and
// unset dates are "". app/lib/pocketbase/server.ts maps those back to null.

const idField = {
	name: "id",
	type: "text",
	system: true,
	primaryKey: true,
	required: true,
	min: 1,
	max: 36,
	pattern: "^[a-z0-9-]+$",
	autogeneratePattern: "[a-z0-9]{15}",
};

const text = (name, opts = {}) => ({ name, type: "text", ...opts });
const num = (name, opts = {}) => ({ name, type: "number", ...opts });
const date = (name, opts = {}) => ({ name, type: "date", ...opts });

function baseCollection(name, fields, indexes = []) {
	return new Collection({
		type: "base",
		name,
		listRule: null,
		viewRule: null,
		createRule: null,
		updateRule: null,
		deleteRule: null,
		fields: [idField, ...fields],
		indexes,
	});
}

migrate(
	(app) => {
		// Fresh PocketBase installs ship a default `users` auth collection. The
		// app does its own auth, so replace it — but only if it's still empty.
		try {
			const builtin = app.findCollectionByNameOrId("users");
			if (builtin.type === "auth") {
				if (app.countRecords("users") > 0) {
					throw new Error("default auth `users` collection is not empty");
				}
				app.delete(builtin);
			}
		} catch (err) {
			if (String(err).includes("not empty")) throw err;
		}

		const users = baseCollection(
			"users",
			[
				num("strava_athlete_id", { onlyInt: true }),
				text("display_name", { required: true }),
				text("slug", { required: true }),
				text("hike_start_date", {
					required: true,
					pattern: "^\\d{4}-\\d{2}-\\d{2}$",
				}),
				text("hike_end_date", { pattern: "^(\\d{4}-\\d{2}-\\d{2})?$" }),
				{
					name: "direction",
					type: "select",
					required: true,
					maxSelect: 1,
					values: ["NOBO", "SOBO"],
				},
				text("lighterpack_url"),
				text("strava_access_token"),
				text("strava_refresh_token"),
				date("strava_token_expires_at"),
				text("email"),
				text("password_hash"),
				date("created_at"),
				date("updated_at"),
			],
			[
				"CREATE UNIQUE INDEX idx_users_slug ON users (slug)",
				"CREATE UNIQUE INDEX idx_users_email ON users (email) WHERE email != ''",
				"CREATE UNIQUE INDEX idx_users_strava ON users (strava_athlete_id) WHERE strava_athlete_id != 0",
			],
		);
		app.save(users);

		const userRel = {
			name: "user_id",
			type: "relation",
			required: true,
			collectionId: users.id,
			cascadeDelete: true,
			maxSelect: 1,
		};

		app.save(
			baseCollection(
				"sync_state",
				[
					userRel,
					date("last_sync_at"),
					{
						name: "status",
						type: "select",
						maxSelect: 1,
						values: ["idle", "syncing", "error"],
					},
					text("error_message"),
				],
				["CREATE UNIQUE INDEX idx_sync_state_user ON sync_state (user_id)"],
			),
		);

		app.save(
			baseCollection(
				"activity_stats",
				[
					userRel,
					num("strava_id", { required: true, onlyInt: true }),
					text("name"),
					date("start_date", { required: true }),
					num("distance_m"),
					num("moving_time_s", { onlyInt: true }),
					num("elevation_gain_m"),
					text("activity_type"),
				],
				[
					"CREATE UNIQUE INDEX idx_activity_stats_user_strava ON activity_stats (user_id, strava_id)",
					"CREATE INDEX idx_activity_stats_start ON activity_stats (user_id, start_date)",
				],
			),
		);

		app.save(
			baseCollection(
				"latest_position",
				[
					userRel,
					num("lat"),
					num("lon"),
					date("activity_date"),
					date("updated_at"),
				],
				[
					"CREATE UNIQUE INDEX idx_latest_position_user ON latest_position (user_id)",
				],
			),
		);

		app.save(
			baseCollection(
				"trail_updates",
				[
					userRel,
					text("title", { required: true }),
					text("body", { required: true }),
					num("lat"),
					num("lon"),
					text("photo_url"),
					date("created_at"),
				],
				[
					"CREATE INDEX idx_trail_updates_date ON trail_updates (user_id, created_at)",
				],
			),
		);

		app.save(
			baseCollection(
				"update_photos",
				[
					userRel,
					{
						name: "file",
						type: "file",
						required: true,
						maxSelect: 1,
						maxSize: 10 * 1024 * 1024,
						mimeTypes: [
							"image/jpeg",
							"image/png",
							"image/webp",
							"image/gif",
							"image/heic",
						],
						protected: false,
					},
				],
				["CREATE INDEX idx_update_photos_user ON update_photos (user_id)"],
			),
		);

		app.save(
			baseCollection(
				"password_reset_tokens",
				[
					userRel,
					text("token_hash", { required: true }),
					date("expires_at", { required: true }),
					date("used_at"),
					date("created_at"),
				],
				[
					"CREATE INDEX idx_password_reset_tokens_hash ON password_reset_tokens (token_hash)",
				],
			),
		);

		app.save(
			baseCollection(
				"subscriptions",
				[
					userRel,
					text("email", { required: true }),
					text("unsubscribe_token", { required: true }),
					date("created_at"),
				],
				[
					"CREATE UNIQUE INDEX idx_subscriptions_token ON subscriptions (unsubscribe_token)",
					"CREATE UNIQUE INDEX idx_subscriptions_user_email ON subscriptions (user_id, email)",
				],
			),
		);

		app.save(
			baseCollection(
				"logs",
				[
					date("ts", { required: true }),
					text("level", { required: true }),
					text("msg", { required: true }),
					{ name: "fields", type: "json", maxSize: 1024 * 1024 },
				],
				[
					"CREATE INDEX idx_logs_ts ON logs (ts)",
					"CREATE INDEX idx_logs_level ON logs (level)",
				],
			),
		);
	},
	(app) => {
		for (const name of [
			"logs",
			"subscriptions",
			"password_reset_tokens",
			"update_photos",
			"trail_updates",
			"latest_position",
			"activity_stats",
			"sync_state",
			"users",
		]) {
			app.delete(app.findCollectionByNameOrId(name));
		}
	},
);
