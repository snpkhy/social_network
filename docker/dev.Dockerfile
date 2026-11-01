# Спільний dev-образ для api та web: код монтується bind-mount'ом,
# залежності запікаються в образ (pnpm install) і сідаються в named volumes
# при першому старті. Зміна pnpm-lock.yaml → перезібрати образ.
FROM node:22-bookworm-slim

# openssl + ca-certificates потрібні Prisma engine
RUN apt-get update \
  && apt-get install -y openssl ca-certificates procps \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Exact version from package.json -> packageManager
RUN npm install -g pnpm@12.14.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/types/package.json ./packages/types/
COPY packages/client-core/package.json ./packages/client-core/
COPY packages/ui/package.json ./packages/ui/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
COPY apps/client/package.json ./apps/client/
RUN pnpm install --frozen-lockfile

