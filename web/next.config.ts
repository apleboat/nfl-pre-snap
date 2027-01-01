import type { NextConfig } from "next";

const headers = [
  // No other site may show these pages inside its own, where it could trick people into clicking or typing.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  // Browsers trust the file type we send instead of guessing one.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites learn which site a visitor came from, but not the page or its query string.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

export default {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers }],
} satisfies NextConfig;
