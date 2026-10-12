FROM node:24-alpine AS dependencies

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable && corepack prepare pnpm@10.34.6 --activate
WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/frontend/package.json apps/frontend/package.json
COPY apps/backend/package.json apps/backend/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

FROM dependencies AS frontend-dev
COPY . .
EXPOSE 5173
CMD ["pnpm", "--filter", "@commander-journal/frontend", "dev", "--host", "0.0.0.0"]

FROM denoland/deno:2.9.7 AS backend-dev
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
CMD ["deno", "run", "--watch=src,../../packages/shared/src", "--allow-net", "--allow-env", "--allow-read", "--allow-write", "src/main.ts"]
