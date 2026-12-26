FROM node:26.13.1-alpine AS dependencies

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
COPY apps/frontend/package.json apps/frontend/package.json
COPY apps/backend/package.json apps/backend/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

FROM dependencies AS frontend-dev
COPY . .
EXPOSE 5173
CMD ["pnpm", "--filter", "@commander-journal/frontend", "dev", "--host", "0.0.0.0"]

FROM dependencies AS frontend-build
COPY . .
ARG VITE_SITE_URL=
ENV VITE_SITE_URL=$VITE_SITE_URL
# Shown in the page footer; the image workflow passes the release tag.
ARG VITE_APP_VERSION=
ENV VITE_APP_VERSION=$VITE_APP_VERSION
RUN pnpm --filter @commander-journal/frontend build

FROM caddy:2.11.9-alpine AS frontend-prod
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=frontend-build /app/apps/frontend/dist /srv
EXPOSE 80

FROM denoland/deno:2.9.10 AS backend-base
USER root
WORKDIR /app
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/apps/backend/node_modules ./apps/backend/node_modules
COPY --from=dependencies /app/apps/frontend/node_modules ./apps/frontend/node_modules
COPY . .
RUN mkdir -p /data && chown -R deno:deno /app /data
USER deno
WORKDIR /app/apps/backend
EXPOSE 8000

FROM backend-base AS backend-dev
CMD ["deno", "run", "--watch=src,../../packages/shared/src", "--allow-net", "--allow-env", "--allow-read", "--allow-write", "src/main.ts"]

FROM backend-base AS backend-prod
CMD ["deno", "run", "--allow-net", "--allow-env", "--allow-read", "--allow-write", "src/main.ts"]
