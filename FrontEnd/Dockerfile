FROM oven/bun:1.5.0-alpine AS builder
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY index.html tsconfig.json vite.config.ts ./
COPY src ./src
ARG FRONTEND_GIT_REVISION
ARG VITE_FAN_API_URL
ENV VITE_FAN_API_URL=$VITE_FAN_API_URL
RUN bun run build

FROM nginx:stable-alpine
COPY --from=builder /app/dist /usr/share/nginx/html/
EXPOSE 80
