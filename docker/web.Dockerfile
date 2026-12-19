FROM node:24-bookworm-slim AS source
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY app.json metro.config.js tsconfig.json ./
COPY assets/ assets/
COPY src/ src/

FROM source AS build
ENV CI=1 EXPO_PUBLIC_SAME_ORIGIN=1 EXPO_NO_TELEMETRY=1
RUN npm run export:web -- --max-workers 2

FROM nginx:stable-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /srv/web/
