# Next.js app. Built as a standalone server (see next.config.ts `output`).
FROM node:22-alpine AS build
WORKDIR /app
RUN npm i -g pnpm@12.8.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# NEXT_PUBLIC_* values are inlined at build time, so they're build args, not runtime env.
ARG NEXT_PUBLIC_BASE_URL
ARG NEXT_PUBLIC_POCKETBASE_URL
RUN test -n "$NEXT_PUBLIC_BASE_URL" && test -n "$NEXT_PUBLIC_POCKETBASE_URL" && pnpm build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
# public/ also holds the trail geojson that app/lib/pct-filter.ts reads at runtime.
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
USER node
EXPOSE 3000
CMD ["node", "server.js"]
