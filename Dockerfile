# RCB Motors — production image (server serves the built client on one port).
#
#   docker build -t rcb-motors .
#   docker run --env-file .env -p 4000:4000 -v rcb_uploads:/app/server/uploads rcb-motors
#
# Or simply: docker compose up -d --build   (see docker-compose.yml)

# ---------------------------------------------------------------------------
# Build stage: install every workspace, then build shared -> server -> client.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

COPY package.json package-lock.json ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci

COPY . .

# Optional build-time contact details baked into the client bundle
# (defaults in client/src/lib/site.ts apply when unset).
ARG VITE_PHONE
ARG VITE_WHATSAPP_NUMBER
ARG VITE_EMAIL
ENV VITE_PHONE=$VITE_PHONE \
    VITE_WHATSAPP_NUMBER=$VITE_WHATSAPP_NUMBER \
    VITE_EMAIL=$VITE_EMAIL

RUN npm run build

# ---------------------------------------------------------------------------
# Runtime stage: the whole built workspace (npm-workspace symlinks intact),
# served by the compiled server. Uploads persist on a mounted volume.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

COPY --from=build /app /app
RUN chmod +x /app/scripts/docker-entrypoint.sh \
 && mkdir -p /app/server/uploads/cars /app/server/uploads/content /app/server/uploads/sell-leads

ENV NODE_ENV=production \
    CLIENT_DIST_DIR=/app/client/dist \
    UPLOADS_DIR=/app/server/uploads

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "const p=process.env.SERVER_PORT||4000;fetch('http://127.0.0.1:'+p+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["sh", "/app/scripts/docker-entrypoint.sh"]
CMD ["node", "server/dist/index.js"]
