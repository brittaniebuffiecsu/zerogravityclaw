# ── ZeroZeroGravityClaw — Dockerfile ─────────────────────────────────────
# Multi-stage build for lean production image on Railway.

FROM node:22-slim AS builder

WORKDIR /app

# Install dependencies first (cached layer)
COPY package.json package-lock.json ./
RUN npm ci --production=false

# Copy source
COPY src/ src/
COPY tsconfig.json ./

# Type-check (fail fast on errors)
RUN npx tsc --noEmit

# ── Production image ──────────────────────────────────────────────
FROM node:22-slim

WORKDIR /app

# Install production deps only
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Copy source (tsx runs TypeScript directly, no build step needed)
COPY src/ src/
COPY tsconfig.json ./

# Railway injects PORT, but ZeroZeroGravityClaw uses long-polling (no port needed for bot)
# Dashboard will use PORT if available, fallback to 3333
ENV NODE_ENV=production

# Start the bot + dashboard
CMD ["npx", "tsx", "src/index.ts"]
