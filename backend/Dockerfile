# ─── Build stage ────────────────────────────────────────────────────────────
FROM node:20-alpine AS build

WORKDIR /app

# Install dependencies (including dev deps for the TypeScript build).
COPY package.json package-lock.json* ./
RUN npm install

# Compile TypeScript.
COPY tsconfig.json ./
COPY src ./src
COPY scripts ./scripts
RUN npm run build

# ─── Runtime stage ──────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

# Production dependencies only.
COPY package.json package-lock.json* ./
RUN npm install --omit=dev && npm cache clean --force

# Compiled output + migrations.
COPY --from=build /app/dist ./dist
COPY src/db/migrations ./dist/src/db/migrations

EXPOSE 3001

CMD ["node", "dist/src/index.js"]
