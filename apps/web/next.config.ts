import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@lsk/core", "@lsk/db"],
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  // PGlite lokal tidak aman dibuka banyak proses: build satu worker bila tanpa DATABASE_URL.
  ...(process.env.DATABASE_URL ? {} : { experimental: { cpus: 1 } }),
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ] }];
  },
};

export default config;
