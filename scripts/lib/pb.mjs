// Shared helpers for the PocketBase dev scripts.
import { execFileSync, spawn } from "node:child_process";
import PocketBase from "pocketbase";
import { ensurePocketbase } from "../get-pocketbase.mjs";

export function requireEnv(...names) {
	const missing = names.filter((n) => !process.env[n]);
	if (missing.length) {
		console.error(
			`Missing env: ${missing.join(", ")}. Copy .env.example to .env and fill it in.`,
		);
		process.exit(1);
	}
	return names.map((n) => process.env[n]);
}

export function pocketbaseUrl() {
	return new URL(process.env.POCKETBASE_URL || "http://127.0.0.1:8090");
}

export async function isHealthy(url = pocketbaseUrl()) {
	try {
		const res = await fetch(new URL("/api/health", url));
		return res.ok;
	} catch {
		return false;
	}
}

export async function waitHealthy(url = pocketbaseUrl(), timeoutMs = 15000) {
	const deadline = Date.now() + timeoutMs;
	while (Date.now() < deadline) {
		if (await isHealthy(url)) return;
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error(`PocketBase did not become healthy at ${url}`);
}

// Creates/updates the superuser from .env. Works offline against pb_data,
// and applies pending pb_migrations first.
export async function prepareDatabase() {
	const [email, password] = requireEnv(
		"POCKETBASE_SUPERUSER_EMAIL",
		"POCKETBASE_SUPERUSER_PASSWORD",
	);
	const bin = await ensurePocketbase();
	execFileSync(bin, ["migrate", "up"], { stdio: "inherit" });
	execFileSync(bin, ["superuser", "upsert", email, password], {
		stdio: "inherit",
	});
	return bin;
}

export function startPocketbase(bin, { stdio = "inherit" } = {}) {
	const url = pocketbaseUrl();
	return spawn(bin, ["serve", `--http=${url.hostname}:${url.port || 80}`], {
		stdio,
	});
}

export async function connect() {
	const [url, email, password] = requireEnv(
		"POCKETBASE_URL",
		"POCKETBASE_SUPERUSER_EMAIL",
		"POCKETBASE_SUPERUSER_PASSWORD",
	);
	const pb = new PocketBase(url);
	pb.autoCancellation(false);
	await pb.collection("_superusers").authWithPassword(email, password);
	return pb;
}
