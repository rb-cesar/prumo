# Gerada a partir da raiz: docker build -f apps/api/Dockerfile .
FROM node:24-alpine
WORKDIR /srv
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
COPY packages/trama-engine/package.json packages/trama-engine/
RUN pnpm install --prod --frozen-lockfile --filter "@prumo/api..."

COPY packages/shared/src packages/shared/src
COPY packages/trama-engine/src packages/trama-engine/src
COPY apps/api/src apps/api/src
COPY apps/api/migrations apps/api/migrations

WORKDIR /srv/apps/api
ENV NODE_ENV=production
USER node
# As migrações que faltam entram antes de a API subir.
CMD ["sh", "-c", "node src/commands/migrate.ts && exec node src/main.ts"]
