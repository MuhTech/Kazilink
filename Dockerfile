# syntax=docker/dockerfile:1
# KaziLink production image: TanStack Start + Nitro (node-server preset).

FROM node:22-slim AS build
WORKDIR /app

# VITE_* values are public and are baked into the browser bundle at build time.
# Pass them as build args. Never pass server secrets as build args.
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ARG VITE_SUPABASE_PROJECT_ID
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY \
    VITE_SUPABASE_PROJECT_ID=$VITE_SUPABASE_PROJECT_ID

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000

# Server-only secrets (SUPABASE_SECRET_KEY, GEMINI_API_KEY, SUPABASE_URL,
# SUPABASE_PUBLISHABLE_KEY) are provided at runtime by the hosting provider.
COPY --from=build /app/.output ./.output

USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
