import type { NextConfig } from "next";

/**
 * Strangler routing (ADR 006). Routes that exist in this app win. Everything else falls through
 * to the legacy Flask app, so every existing page keeps working on one origin and one cookie jar.
 */
const LEGACY = process.env.LEGACY_URL ?? "http://127.0.0.1:5312";
const API = process.env.API_URL ?? "http://127.0.0.1:8000";

const config: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: "/api/v2/:path*", destination: `${API}/api/v2/:path*` },
        { source: "/legacy", destination: `${LEGACY}/` },
        { source: "/_workspace/lens", destination: `${LEGACY}/_workspace/lens` },
        { source: "/_workspace/studio", destination: `${LEGACY}/_workspace/studio` },
        { source: "/static/:path*", destination: `${LEGACY}/static/:path*` },
        { source: "/api/v1/:path*", destination: `${LEGACY}/api/v1/:path*` },
        { source: "/api/catalog", destination: `${LEGACY}/api/catalog` },
        { source: "/api/mix", destination: `${LEGACY}/api/mix` },
        { source: "/api/selection", destination: `${LEGACY}/api/selection` },
        { source: "/api/scene-query", destination: `${LEGACY}/api/scene-query` },
      ],
      fallback: [],
    };
  },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }, {
      // Only the two workspace documents may be framed by the same origin.
      source: "/_workspace/:workspace(lens|studio)",
      headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
    }];
  },
};

export default config;
