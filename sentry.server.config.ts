import * as Sentry from "@sentry/nextjs";

// Initialised on the Node.js server via instrumentation.ts (NEXT_RUNTIME === "nodejs").
// Only active in production when NEXT_PUBLIC_SENTRY_DSN is set.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  enabled: process.env.NODE_ENV === "production" && !!process.env.NEXT_PUBLIC_SENTRY_DSN,
});
