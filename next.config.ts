import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native print/preview routes need the Node runtime and uncached responses.
  // Cache Components is left off until a later phase opts specific pages in.
  serverExternalPackages: [
    "@resvg/resvg-js",
    "@napi-rs/canvas",
    "pdfjs-dist",
  ],
  outputFileTracingIncludes: {
    "/api/internal/phase0/**": ["./assets/fonts/**/*"],
    "/api/internal/**": ["./assets/fonts/**/*"],
    "/api/v1/fonts/**": ["./assets/fonts/**/*"],
    "/api/v1/designs/**": ["./assets/fonts/**/*"],
    "/api/v1/jobs/**": ["./assets/fonts/**/*"],
    "/api/v1/proofs/**": ["./assets/fonts/**/*"],
    "/api/v1/checkout/**": ["./assets/fonts/**/*"],
    "/api/v1/csv/**": ["./assets/fonts/**/*"],
    "/api/internal/print-worker": ["./assets/fonts/**/*"],
    // These also draw proofs, print files or scores, so they read the fonts too.
    "/api/v1/admin/**": ["./assets/fonts/**/*"],
    "/api/v1/uploads/**": ["./assets/fonts/**/*"],
    "/api/webhooks/**": ["./assets/fonts/**/*"],
    "/account/designs": ["./assets/fonts/**/*"],
  },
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
