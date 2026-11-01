// `npm run db:reset`: wipes the local PocketBase (pb_data/), re-applies the
// migrations and superuser, and loads the demo seed data.
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import {
	isHealthy,
	pocketbaseUrl,
	prepareDatabase,
	startPocketbase,
	waitHealthy,
} from "./lib/pb.mjs";

if (await isHealthy()) {
	console.error(
		`PocketBase is running at ${pocketbaseUrl()}. Stop it (and dev:all) before resetting.`,
	);
	process.exit(1);
}

if (process.env.POCKETBASE_URL && !["localhost", "127.0.0.1"].includes(pocketbaseUrl().hostname)) {
	console.error("Refusing to reset: POCKETBASE_URL is not local.");
	process.exit(1);
}

rmSync("pb_data", { recursive: true, force: true });
console.log("[reset] deleted pb_data/");

const bin = await prepareDatabase();
const server = startPocketbase(bin, { stdio: "ignore" });
try {
	await waitHealthy();
	execFileSync(process.execPath, ["scripts/seed-dev.mjs"], { stdio: "inherit" });
} finally {
	server.kill("SIGTERM");
}
console.log("[reset] done");
