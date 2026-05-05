FROM node:20-alpine AS builder
RUN corepack enable && corepack prepare pnpm@latest --activate

WORKDIR /app

# Workspace files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc tsconfig.base.json ./
COPY lib/ ./lib/
COPY artifacts/greenco-dashboard/ ./artifacts/greenco-dashboard/

# Override to linux arch (lockfile was generated on Windows)
RUN sed -i 's/supported-architectures-os=.*/supported-architectures-os=linux/' .npmrc && \
    sed -i 's/supported-architectures-cpu=.*/supported-architectures-cpu=x64/' .npmrc

RUN pnpm install --no-frozen-lockfile --filter @workspace/greenco-dashboard...

WORKDIR /app/artifacts/greenco-dashboard
RUN pnpm build

# ---- Production image ----
FROM nginx:alpine AS runner

# envsubst is included in nginx:alpine via gettext
COPY --from=builder /app/artifacts/greenco-dashboard/dist/public /usr/share/nginx/html
COPY artifacts/greenco-dashboard/nginx.conf /etc/nginx/templates/default.conf.template

# nginx-entrypoint uses /etc/nginx/templates/ to run envsubst and output to /etc/nginx/conf.d/
# API_URL must be set at runtime (Cloud Run env var)
ENV API_URL=http://localhost:3000

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
