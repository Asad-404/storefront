import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

// Security headers on every page. The Content Security Policy keeps the site out of other sites'
// frames (clickjacking) and only runs scripts from this site; Next.js needs 'unsafe-inline' for its
// own inline scripts without nonces. Images and API calls may use any https address (product photos,
// the API on Render). 'unsafe-eval' is only for `next dev`.
const isDev = process.env.NODE_ENV === "development";

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data: https:",
  "font-src 'self'",
  "connect-src 'self' https:" + (isDev ? " http://localhost:5000 ws:" : ""),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

// When DOCKER_BUILD=true (set by the Dockerfile build arg), emit a standalone
// server bundle so the production image only needs node server.js to start.
// Vercel builds never set this var, so the Vercel deployment is unaffected.
const isDockerBuild = process.env.DOCKER_BUILD === "true";

const nextConfig: NextConfig = {
  ...(isDockerBuild && { output: "standalone" }),
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  async redirects() {
    // The collection used to live at /shop, and search results at "/?search=..." (the search word
    // carries over by itself); keep old links and search results working
    return [
      { source: "/shop", destination: "/saree", permanent: true },
      { source: "/", has: [{ type: "query", key: "search", value: ".+" }], destination: "/saree", permanent: false },
    ];
  },
  images: {
    // Cloudinary serves pre-optimized images (f_auto, q_auto, w_400, w_1000) so the
    // Lightsail container never spends CPU or RAM resizing on the fly.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "images.pexels.com",
      },
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      }
    ],
  },
};

export default withSentryConfig(nextConfig, {
  // These are only used at build time to upload source maps to Sentry.
  // If SENTRY_AUTH_TOKEN is not set the upload is silently skipped — the build still succeeds.
  org: process.env.SENTRY_ORG,
  project: "coovi-storefront",
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: true,
  sourcemaps: {
    // Delete .js.map files from the Docker image after uploading — source maps
    // should not be served publicly. The Sentry dashboard will still have them.
    deleteSourcemapsAfterUpload: true,
  },
});
