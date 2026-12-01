import path from "node:path";

import type { NextConfig } from "next";

// The landing is a zone of metobe.ru: the cloud app answers the domain and passes the guest's «/» to this app
// (apps/web/proxy.ts). Its own files live under /_site so they never meet the app's /_next. Files from public/ do not
// get the prefix by themselves — they sit in public/_site.
const nextConfig: NextConfig = {
  assetPrefix: "/_site",
  // No dev badge over the page: it covers the corner of the screen.
  devIndicators: false,
  experimental: {
    // The form posts to metobe.ru while this app listens elsewhere, so the origin check needs the public host.
    serverActions: { allowedOrigins: ["metobe.ru", "localhost:3000"] },
  },
  output: "standalone",
  // Trace from the monorepo root so workspace packages end up in the standalone build.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  reactCompiler: true,
  transpilePackages: ["@metobe/ui"],
};

export default nextConfig;
