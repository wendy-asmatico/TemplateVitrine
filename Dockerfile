# ─────────────────────────────────────────────────────────────
# Site vitrine La Forge — image Docker (Node 24 + SQLite)
#
#   docker compose up --build        (voir docker-compose.yml)
#
# Données persistantes (base + images du client) : /app/data
# → toujours monter un volume sur ce dossier.
# ─────────────────────────────────────────────────────────────

FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /app

# 1. Toutes les dépendances (pour construire le site)
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# 2. Construction du site
FROM deps AS build
COPY . .
RUN pnpm build

# 3. Dépendances de production uniquement (image finale plus légère)
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --prod

# 4. Image finale
FROM node:24-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=4321
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json forge.config.json ./
COPY seed ./seed
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data
USER node
VOLUME ["/app/data"]
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
	CMD node -e "fetch('http://127.0.0.1:4321/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "./dist/server/entry.mjs"]
