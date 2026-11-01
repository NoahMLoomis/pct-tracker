// Downloads the pinned PocketBase binary to ./pocketbase if it's missing or
// the wrong version. Usage: node scripts/get-pocketbase.mjs
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const POCKETBASE_VERSION = "0.40.4";
const BIN = join(process.cwd(), process.platform === "win32" ? "pocketbase.exe" : "pocketbase");

function installedVersion() {
	if (!existsSync(BIN)) return null;
	try {
		return execFileSync(BIN, ["--version"], { encoding: "utf8" }).trim().split(" ").pop();
	} catch {
		return null;
	}
}

export async function ensurePocketbase() {
	const current = installedVersion();
	if (current === POCKETBASE_VERSION) return BIN;

	const os = { linux: "linux", darwin: "darwin", win32: "windows" }[process.platform];
	const arch = { x64: "amd64", arm64: "arm64" }[process.arch];
	if (!os || !arch) throw new Error(`Unsupported platform ${process.platform}/${process.arch}`);

	const url = `https://github.com/pocketbase/pocketbase/releases/download/v${POCKETBASE_VERSION}/pocketbase_${POCKETBASE_VERSION}_${os}_${arch}.zip`;
	console.log(`[pocketbase] ${current ? `replacing v${current}` : "installing"} → v${POCKETBASE_VERSION}`);
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Download failed: ${res.status} ${url}`);

	const dir = mkdtempSync(join(tmpdir(), "pocketbase-"));
	try {
		const zip = join(dir, "pb.zip");
		writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
		execFileSync("unzip", ["-o", "-q", zip, "-d", dir]);
		renameSync(join(dir, BIN.endsWith(".exe") ? "pocketbase.exe" : "pocketbase"), BIN);
		chmodSync(BIN, 0o755);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
	return BIN;
}

if (import.meta.url === `file://${process.argv[1]}`) {
	await ensurePocketbase();
	console.log(`[pocketbase] v${POCKETBASE_VERSION} ready at ${BIN}`);
}
