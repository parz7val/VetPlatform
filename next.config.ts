import type { NextConfig } from "next";

const rawTunnels = process.env.AUTHORIZED_DEV_TUNNELS || "";
const parsedTunnels = rawTunnels
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => {
    return origin && !origin.includes("*") && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(origin);
  });

const rawAppUrl = process.env.NEXT_PUBLIC_APP_URL || "";
let appHost = "";
try {
  if (rawAppUrl) {
    appHost = new URL(rawAppUrl).host;
  }
} catch {
  // Invalid URL string ignored
}

const isDev = process.env.NODE_ENV === 'development';
const devOrigins = isDev ? [
  "localhost:3000",
  "localhost:3005",
  "localhost:8080",
  "127.0.0.1:3000",
  "127.0.0.1:3005",
  "127.0.0.1:8080",
  "*.trycloudflare.com",
  "*.loca.lt",
  ...parsedTunnels,
] : [];

const allowedOriginsList = Array.from(new Set([
  ...(appHost ? [appHost] : []),
  ...devOrigins,
]));

const nextConfig: NextConfig = {
  output: "standalone",
  typescript: {
    // Ya verificado en el job 'ci' (pnpm tsc --noEmit). Evita duplicar el type-check en Docker.
    ignoreBuildErrors: true,
  },
  allowedDevOrigins: [
    "localhost:3000",
    "localhost:3005",
    "127.0.0.1:3000",
    "127.0.0.1:3005",
    "*.trycloudflare.com",
    "*.loca.lt",
    ...parsedTunnels
  ],
  experimental: {
    serverActions: {
      bodySizeLimit: "200mb",
      allowedOrigins: allowedOriginsList,
    },
  },
  turbopack: {
    root: __dirname,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self)" },
        ],
      },
    ];
  },
};

export default nextConfig;
