import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const isLocal = process.env.NEXT_PUBLIC_MODE === "local";
const basePath = process.env.NEXT_PUBLIC_BASE ?? "";

// CSP nur in Produktion: der Dev-Server braucht eval und WebSockets (HMR).
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["better-sqlite3"],
  // Statischer Build für das iPhone: Header kommen dort aus public/_headers.
  ...(isLocal ? { output: "export" as const, ...(basePath ? { basePath } : {}) } : {
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), interest-cohort=()" },
    ];
    return [
      { source: "/:path*", headers: isProd ? [...common, { key: "Content-Security-Policy", value: csp }] : common },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
  }),
};

export default config;
