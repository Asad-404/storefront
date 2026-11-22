# ── Build stage ───────────────────────────────────────────────────────────────
FROM node:22-alpine AS builder
WORKDIR /app

# DOCKER_BUILD=true triggers output:'standalone' in next.config.ts
ARG DOCKER_BUILD=true
ENV DOCKER_BUILD=$DOCKER_BUILD

# NEXT_PUBLIC_* variables are baked into the JS bundle at build time.
# They are passed as --build-arg from GitHub Actions (never from .env.production).
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_WHATSAPP_NUMBER
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_WHATSAPP_NUMBER=$NEXT_PUBLIC_WHATSAPP_NUMBER

# Sentry build-time args: used by withSentryConfig in next.config.ts to upload source maps.
# When not set the build still succeeds; source map upload is simply skipped.
ARG NEXT_PUBLIC_SENTRY_DSN
ARG SENTRY_ORG
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN
ENV SENTRY_ORG=$SENTRY_ORG

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
# skip the Vercel-only wake-api script; the API is already up in docker-compose
RUN --mount=type=secret,id=sentry_auth_token,env=SENTRY_AUTH_TOKEN pnpm build

# ── Production stage ──────────────────────────────────────────────────────────
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# standalone output bundles its own node_modules copy — no pnpm needed here
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static     ./.next/static
COPY --from=builder /app/public           ./public

EXPOSE 3000
CMD ["node", "server.js"]
