#!/bin/sh
# RCB Motors container entrypoint: apply database migrations, then hand
# over to the CMD (the compiled server). Migrations are idempotent, so
# running this on every boot is safe. Set SKIP_MIGRATIONS=1 when migrations
# are applied separately (e.g. a PaaS release command).
set -e

if [ "${SKIP_MIGRATIONS:-}" != "1" ]; then
  echo "[entrypoint] Running prisma migrate deploy..."
  cd /app/server && npx --no-install prisma migrate deploy --schema=prisma/schema.prisma
fi

echo "[entrypoint] Starting: $*"
exec "$@"
