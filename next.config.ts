import type { NextConfig } from "next";

const legacyDestination = "https://majesticfreedom.com/done-owing";

const nextConfig: NextConfig = {
  async redirects() {
    // `has` host values are matched with ^value$, so dots must be escaped.
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "doneowing\\.com" }],
        destination: legacyDestination,
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www\\.doneowing\\.com" }],
        destination: legacyDestination,
        permanent: true,
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
