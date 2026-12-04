import type { NextConfig } from "next";

const allowedDevOrigins = Array.from(
  new Set(
    [
      "*.run.app",
      ...(process.env.NG_ALLOWED_HOSTS?.split(",").map((h) => h.trim()) ?? []),
      ...(process.env.APP_URL
        ? (() => {
            try {
              return [new URL(process.env.APP_URL).hostname];
            } catch {
              return [];
            }
          })()
        : []),
    ].filter(Boolean),
  ),
);

const nextConfig: NextConfig = {
  allowedDevOrigins,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["web-push"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-store, no-cache, must-revalidate, proxy-revalidate",
          },
          {
            key: "Pragma",
            value: "no-cache",
          },
          {
            key: "Expires",
            value: "0",
          },
          {
            key: "Content-Type",
            value: "application/javascript; charset=utf-8",
          },
          {
            key: "Service-Worker-Allowed",
            value: "/",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
