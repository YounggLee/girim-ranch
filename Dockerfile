# Next.js standalone build of the site and Payload admin. Migrations run when the server starts (prodMigrations).
FROM node:24-alpine AS base
RUN apk add --no-cache libc6-compat && corepack enable pnpm
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Full source and dependencies; also used for one-off jobs such as `pnpm seed` (docker compose run --rm tools pnpm seed).
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
# Build without a database: pages that read Payload render per request (force-dynamic).
RUN pnpm build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
# Uploaded photos live here; mount a volume so they survive a redeploy.
RUN mkdir -p media .next && chown nextjs:nodejs media .next
USER nextjs
EXPOSE 3000
CMD ["node", "server.js"]
