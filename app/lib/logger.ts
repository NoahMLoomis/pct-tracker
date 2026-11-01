import { getPb } from "./pocketbase/server";

type LogLevel = "info" | "warn" | "error";
type Fields = Record<string, unknown>;

const enabled = Boolean(
	process.env.POCKETBASE_URL && process.env.POCKETBASE_SUPERUSER_EMAIL,
);

function persist(level: LogLevel, msg: string, fields?: Fields) {
	if (!enabled) return;
	getPb()
		.then((pb) =>
			pb.collection("logs").create({
				ts: new Date().toISOString(),
				level,
				msg,
				fields: fields ?? null,
			}),
		)
		.catch((err) => {
			console.error(
				JSON.stringify({
					level: "error",
					msg: "failed to persist log",
					detail: err instanceof Error ? err.message : String(err),
				}),
			);
		});
}

function emit(level: LogLevel, msg: string, fields?: Fields) {
	const entry = { level, msg, ts: new Date().toISOString(), ...fields };
	(level === "error" ? console.error : console.log)(JSON.stringify(entry));
	persist(level, msg, fields);
}

export const logger = {
	info: (msg: string, fields?: Fields) => emit("info", msg, fields),
	warn: (msg: string, fields?: Fields) => emit("warn", msg, fields),
	error: (msg: string, fields?: Fields) => emit("error", msg, fields),
};
