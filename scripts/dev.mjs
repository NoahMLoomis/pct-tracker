// `npm run dev:all`: runs local PocketBase + Next.js together.
// Fetches the PocketBase binary if needed, applies migrations, ensures the
// superuser from .env exists, then starts both and stops both on Ctrl-C.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import {
	connect,
	isHealthy,
	pocketbaseUrl,
	prepareDatabase,
	requireEnv,
	startPocketbase,
	waitHealthy,
} from "./lib/pb.mjs";

requireEnv("POCKETBASE_URL", "SESSION_SECRET");

if (await isHealthy()) {
	console.error(
		`Something is already serving PocketBase at ${pocketbaseUrl()}. Stop it first.`,
	);
	process.exit(1);
}

const bin = await prepareDatabase();

const children = [];
function prefixed(name, child) {
	for (const stream of [child.stdout, child.stderr]) {
		createInterface({ input: stream }).on("line", (line) =>
			console.log(`[${name}] ${line}`),
		);
	}
	children.push(child);
	child.on("exit", (code) => {
		console.log(`[${name}] exited (${code ?? "signal"})`);
		shutdown(code ?? 0);
	});
	return child;
}

let stopping = false;
function shutdown(code = 0) {
	if (stopping) return;
	stopping = true;
	for (const c of children) if (c.exitCode === null) c.kill("SIGTERM");
	setTimeout(() => process.exit(code), 500);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

prefixed("pb", startPocketbase(bin, { stdio: ["ignore", "pipe", "pipe"] }));
await waitHealthy();

const pb = await connect();
const { totalItems } = await pb.collection("users").getList(1, 1);
if (totalItems === 0) {
	console.log(
		"[dev] Database is empty. In another terminal run `npm run seed` for demo data, or `npm run migrate:supabase -- --dev` for a scrubbed copy of production.",
	);
}
console.log(
	`[dev] PocketBase admin UI: ${new URL("/_/", pocketbaseUrl())}`,
);

prefixed(
	"next",
	spawn("node_modules/.bin/next", ["dev"], {
		stdio: ["ignore", "pipe", "pipe"],
		env: { ...process.env, FORCE_COLOR: "1" },
	}),
);
