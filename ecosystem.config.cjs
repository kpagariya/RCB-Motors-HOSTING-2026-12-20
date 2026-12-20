/* global module */
/**
 * PM2 process file for a bare-metal/VPS deployment (alternative to Docker).
 *
 *   npm ci && npm run build
 *   cp .env.example .env   # edit: NODE_ENV=production, real secrets/URLs
 *   npx prisma migrate deploy --schema=server/prisma/schema.prisma
 *   npm run seed           # first deploy only
 *   pm2 start ecosystem.config.cjs
 *   pm2 save && pm2 startup
 *
 * Single instance on purpose: the login throttle and reservation sweeper
 * are in-process. Do not raise `instances` without moving those to Redis/a
 * shared store. Behind Nginx, terminate TLS there (see README).
 */
module.exports = {
  apps: [
    {
      name: "rcb-motors",
      script: "server/dist/index.js",
      cwd: "/var/www/rcb-motors",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        SERVER_PORT: "4000"
        // All other settings (DATABASE_URL, JWT_SECRET, CLIENT_URL,
        // PUBLIC_SITE_URL, OWNER_*, PHONE, WHATSAPP_NUMBER) come from the
        // repo-root .env, which the server loads at boot.
      }
    }
  ]
};
