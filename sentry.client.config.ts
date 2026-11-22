import * as Sentry from "@sentry/nextjs";

// Initialised in the browser. Only active in production when NEXT_PUBLIC_SENTRY_DSN is set.
// withSentryConfig in next.config.ts injects this file into the client bundle automatically.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  enabled: process.env.NODE_ENV === "production" && !!process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Strip query strings and cookies from request URLs before sending — they can contain PII.
  beforeSend(event) {
    if (event.request?.url) {
      try {
        const url = new URL(event.request.url);
        url.search = "";
        event.request.url = url.toString();
      } catch {
        // unparseable URL, leave as-is
      }
    }
    if (event.request?.cookies) {
      delete event.request.cookies;
    }
    return event;
  },

  // Browser noise that is not actionable.
  ignoreErrors: [
    "ResizeObserver loop limit exceeded",
    "Non-Error promise rejection captured",
  ],
});
