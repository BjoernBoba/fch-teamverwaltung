import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentUpgrade: "security",
  },
  // cacheComponents und partialPrefetching deaktiviert – die App ist vollständig
  // dynamisch (Session-basiert) und verträgt sich nicht mit statischem Vorrendern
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
