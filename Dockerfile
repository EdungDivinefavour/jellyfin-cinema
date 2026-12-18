FROM node:24-bookworm-slim AS ui
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ENV NODE_OPTIONS=--max-old-space-size=4096
RUN npm run build:production

FROM jellyfin/jellyfin:12.4
ENV JELLYFIN_WEB_DIR=/jellyfin/jellyfin-web
COPY --from=ui /src/dist /jellyfin/jellyfin-web
