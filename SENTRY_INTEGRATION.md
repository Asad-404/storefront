# Sentry Integration Guide

This document describes the implemented Sentry integration for the production storefront. Customer data is sanitized before browser errors are sent.

> **Current status:** Sentry is implemented in `master` (commit `7c4d180`) for browser, Node.js and Edge runtimes. The Docker build is wired to upload source maps when credentials are supplied. A credentialed upload and Docker smoke test remain pending; see the docs repository's pre-deployment checklist.

## How Error Tracking Works

### Client-Side Error Flow
1. Error occurs (network failure, API error, etc.)
2. `parseApiError()` converts it to structured `AppError`
3. `logError()` sanitizes context and sends to Sentry
4. Sentry groups errors by correlation ID and error code
5. You can trace errors across backend and frontend using correlation ID

### What Gets Sent to Sentry (Safe)
- ✅ Error code (e.g., `NETWORK_ERROR`, `TIMEOUT_ERROR`)
- ✅ HTTP status code
- ✅ Correlation ID (for tracing backend errors)
- ✅ Timestamp
- ✅ User agent and URL
- ✅ Context identifiers (e.g., `checkout_submit`, `product_listing`)
- ✅ Non-sensitive metadata (item counts, page names)

### What's Redacted (Protected)
- ❌ Customer names, phones, addresses
- ❌ Order details and cart contents
- ❌ Form field values
- ❌ API keys and tokens
- ❌ Any field containing: `phone`, `email`, `password`, `address`, `customerName`, `secret`, `token`

## Implemented Configuration

The integration is already present in `master`:

- `sentry.client.config.ts` initializes browser reporting.
- `sentry.server.config.ts` initializes Node.js server reporting.
- `sentry.edge.config.ts` initializes Edge runtime reporting.
- `instrumentation.ts` registers the server and Edge runtime configuration.
- `next.config.ts` wraps the config with `withSentryConfig` and removes uploaded source maps from the image.

Sentry is enabled only in production when `NEXT_PUBLIC_SENTRY_DSN` is set. The browser and server configurations use a 10% trace sample rate.

## Environment Variables

Set `NEXT_PUBLIC_SENTRY_DSN` as a build-time value. For the Docker/VPS build, also provide:

```env
NEXT_PUBLIC_SENTRY_DSN=https://your-sentry-dsn@sentry.io/your-project-id
SENTRY_ORG=your-org-slug
SENTRY_AUTH_TOKEN=your-build-token
```

`SENTRY_AUTH_TOKEN` is passed to Docker BuildKit as a secret and is not stored in the image. The GitHub Actions workflow supplies the Sentry build arguments and secret. The runtime `.env.production` file does not need the DSN because it is baked into the bundle at build time.

## Source Maps

The Docker build runs `pnpm build` through `withSentryConfig`. When the Sentry credentials are present, source maps are uploaded during the build and deleted from the image afterward. A credentialed build still needs to be run before launch to verify the upload against the production Sentry project.

## Local Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
DOCKER_BUILD=true pnpm build
```

The Docker image build and container smoke test require Docker and are tracked in the pre-deployment checklist.

## Tracing Errors with Correlation ID

When an error occurs:

1. **Frontend**: Check Sentry for the error with correlation ID
2. **Backend**: Search logs for the same correlation ID
3. **Trace the flow**: Backend → API → Frontend

Example:
```
Frontend Error:
  Code: EXTERNAL_SERVICE_ERROR
  Correlation ID: req_abc123xyz
  Context: checkout_submit
  
Backend Log (search for req_abc123xyz):
  [ERROR] Steadfast API timeout
  Request ID: req_abc123xyz
  Endpoint: POST /api/orders
```

## Sentry Dashboard Setup

### Recommended Alerts

1. **High Error Rate**: Alert when error rate exceeds 5% in 5 minutes
2. **Critical Errors**: Alert on any `INTERNAL_ERROR` or 500 status
3. **Checkout Failures**: Alert on errors with context `checkout_submit`

### Useful Filters

- `error_code:NETWORK_ERROR` - Network issues
- `error_code:TIMEOUT_ERROR` - API timeouts
- `status_code:500` - Server errors
- `tags.context:checkout_submit` - Checkout errors

## Data Privacy Compliance

The `sanitizeContext()` function automatically redacts:
- Personal identifiable information (PII)
- Payment information
- Form data
- Customer details

Review `lib/errorParser.ts` `sanitizeContext()` function to add more sensitive keys if needed.

## Example: What Sentry Receives

### Safe Error Report
```json
{
  "message": "Request timeout. The server took too long to respond.",
  "level": "warning",
  "tags": {
    "error_code": "TIMEOUT_ERROR",
    "status_code": 504
  },
  "contexts": {
    "error_details": {
      "code": "TIMEOUT_ERROR",
      "statusCode": 504,
      "isRetryable": true,
      "timestamp": "2026-11-17T12:34:56.789Z"
    },
    "additional_context": {
      "context": "checkout_submit",
      "itemCount": "[redacted]",
      "area": "inside_dhaka"
    }
  },
  "fingerprint": ["TIMEOUT_ERROR", "req_abc123"]
}
```

Note: Customer name, phone, address, and cart items are NOT included.

## Monitoring Best Practices

1. **Regular Reviews**: Check Sentry dashboard weekly
2. **Set Quotas**: Limit events per month to control costs
3. **Alert Fatigue**: Only alert on actionable errors
4. **Correlation IDs**: Use them to trace backend issues
5. **Error Budgets**: Set acceptable error rates per service

## Testing Error Logging

To verify error logging works without sensitive data:

1. Open browser DevTools Console
2. Trigger an error (e.g., checkout with network disabled)
3. Check console output for `[AppError]`
4. Verify no customer data appears in the log
5. Check Sentry dashboard (in production)

## Troubleshooting

### Errors Not Appearing in Sentry

1. Check `NEXT_PUBLIC_SENTRY_DSN` is set
2. Verify Sentry is initialized: `window.Sentry` should exist
3. Check browser console for Sentry errors
4. Ensure `NODE_ENV=production`

### Too Many Events

1. Reduce `tracesSampleRate` in config
2. Add more patterns to `ignoreErrors`
3. Set up event quotas in Sentry dashboard

### Missing Context

1. Update `logError()` calls to include relevant context
2. Ensure context keys are not in `sensitiveKeys` list
3. Check `sanitizeContext()` isn't over-redacting
