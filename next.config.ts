import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev server's own badge, out of the way of the tab bar. It never shows on the live app.
  devIndicators: { position: "top-right" },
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
