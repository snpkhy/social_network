# Спільний dev-образ для api та web: код монтується bind-mount'ом,
# залежності запікаються в образ (npm ci) і сідаються в named volumes
# при першому старті. Зміна package-lock.json → перезібрати образ.
FROM node:22-bookworm-slim

# openssl + ca-certificates потрібні Prisma engine
RUN apt-get update \
  && apt-get install -y openssl ca-certificates procps \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/types/package.json ./packages/types/
COPY packages/ui/package.json ./packages/ui/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY apps/web/package.json ./apps/web/
COPY apps/api/package.json ./apps/api/
COPY apps/mobile/package.json ./apps/mobile/
RUN npm ci

