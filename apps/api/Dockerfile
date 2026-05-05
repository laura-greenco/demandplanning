FROM node:20-alpine AS builder
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Workspace files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc tsconfig.base.json ./
COPY lib/ ./lib/
COPY apps/api/ ./apps/api/

# Override to linux arch (lockfile was generated on Windows)
RUN sed -i 's/supported-architectures-os=.*/supported-architectures-os=linux/' .npmrc && \
    sed -i 's/supported-architectures-cpu=.*/supported-architectures-cpu=x64/' .npmrc

RUN pnpm install --no-frozen-lockfile --filter @greenco/api...

WORKDIR /app/apps/api
RUN pnpm exec prisma generate && pnpm build

# ---- Production image ----
FROM node:20-alpine AS runner
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY lib/ ./lib/
COPY apps/api/package.json ./apps/api/

RUN sed -i 's/supported-architectures-os=.*/supported-architectures-os=linux/' .npmrc && \
    sed -i 's/supported-architectures-cpu=.*/supported-architectures-cpu=x64/' .npmrc

# Prod deps only, skip scripts to avoid prisma generate (we copy the generated client)
RUN pnpm install --no-frozen-lockfile --filter @greenco/api... --prod --ignore-scripts

# Copy build artifacts
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/node_modules/.prisma ./apps/api/node_modules/.prisma
COPY apps/api/prisma ./apps/api/prisma

EXPOSE 3000

# Migrate then start (migrate deploy is idempotent and safe for Cloud Run)
WORKDIR /app/apps/api
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && node dist/main"]
