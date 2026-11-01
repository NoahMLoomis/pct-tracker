import type { NextConfig } from "next";

// Trail update photos are served by PocketBase.
const pocketbaseUrl = new URL(
  process.env.NEXT_PUBLIC_POCKETBASE_URL || "http://127.0.0.1:8090",
);
const isLocalPocketbase = ["localhost", "127.0.0.1"].includes(
  pocketbaseUrl.hostname,
);

const nextConfig: NextConfig = {
  output: "standalone", // for the Docker image
  images: {
    remotePatterns: [
      new URL("/api/files/**", pocketbaseUrl),
      // Legacy Supabase Storage photos, until the data migration rewrites them.
      new URL("https://iycrudkclbzebubzcort.supabase.co/**/*"),
    ],
    // Next blocks image optimization from private IPs; allow it for local dev.
    dangerouslyAllowLocalIP: isLocalPocketbase,
  },
};

export default nextConfig;
