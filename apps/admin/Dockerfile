# RythuLink admin panel.
# Build context MUST be the repo root (the app depends on the
# @rythulink/api workspace package):
#   docker build -f apps/admin/Dockerfile -t rythulink-admin .
# In docker-compose.yml use:  build: { context: ., dockerfile: apps/admin/Dockerfile }

FROM node:22-alpine AS build
WORKDIR /repo
RUN corepack enable && corepack prepare pnpm@10.28.0 --activate

# Workspace manifests first for layer caching.
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/admin/package.json apps/admin/
COPY packages/api/package.json packages/api/
RUN pnpm install --frozen-lockfile --filter @rythulink/admin...

COPY tsconfig.base.json ./
COPY packages/api packages/api
COPY apps/admin apps/admin

# Baked into the static bundle at build time; override per environment.
# Default: live backend (matches src/api.ts). Override for local dev.
ARG VITE_API_URL=https://rythulink-api.onrender.com/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm --filter @rythulink/admin build

FROM nginx:alpine
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/admin/dist /usr/share/nginx/html
EXPOSE 80
