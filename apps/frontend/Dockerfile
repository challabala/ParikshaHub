FROM node:22-alpine AS builder

WORKDIR /app

COPY apps/frontend/package.json ./
RUN npm ci

COPY apps/frontend/src ./src
COPY apps/frontend/index.html ./
COPY apps/frontend/vite.config.ts ./
COPY apps/frontend/tailwind.config.js ./
COPY apps/frontend/postcss.config.js ./

RUN npm run build

FROM node:22-alpine AS production

WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules

EXPOSE 5173

CMD ["vite", "dev", "--host"]