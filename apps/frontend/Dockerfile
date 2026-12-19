FROM node:22.12.0-alpine AS base
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/frontend/package.json apps/frontend/tsconfig.json apps/frontend/tsconfig.node.json ./apps/frontend/

FROM base AS development
RUN npm ci --workspace=frontend --include-workspace-root
COPY apps/frontend/index.html apps/frontend/vite.config.ts apps/frontend/tailwind.config.js apps/frontend/postcss.config.js ./apps/frontend/
COPY apps/frontend/src ./apps/frontend/src
RUN chown -R node:node /app
USER node
EXPOSE 5173
CMD ["npm", "run", "dev", "--workspace=frontend", "--", "--host", "0.0.0.0"]

FROM base AS builder
RUN npm ci --workspace=frontend --include-workspace-root
COPY apps/frontend/index.html apps/frontend/vite.config.ts apps/frontend/tailwind.config.js apps/frontend/postcss.config.js ./apps/frontend/
COPY apps/frontend/src ./apps/frontend/src
RUN npm run build --workspace=frontend

FROM nginx:1.27.3-alpine AS production
COPY --from=builder /app/apps/frontend/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
