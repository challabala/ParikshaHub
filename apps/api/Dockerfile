FROM node:22.12.0-alpine AS base
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json apps/api/tsconfig.json ./apps/api/

FROM base AS development
RUN npm ci --workspace=api --include-workspace-root
COPY apps/api/src ./apps/api/src
RUN chown -R node:node /app
USER node
EXPOSE 4000
CMD ["npm", "run", "dev", "--workspace=api"]

FROM base AS builder
RUN npm ci --workspace=api --include-workspace-root
COPY apps/api/src ./apps/api/src
RUN npm run build --workspace=api

FROM node:22.12.0-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/
RUN npm ci --workspace=api --include-workspace-root --omit=dev
COPY --from=builder /app/apps/api/dist ./apps/api/dist
RUN chown -R node:node /app
USER node
EXPOSE 4000
CMD ["node", "apps/api/dist/server.js"]
