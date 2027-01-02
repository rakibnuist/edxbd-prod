#!/bin/sh

# Exit immediately if a command exits with a non-zero status
set -e

echo "Starting Next.js Docker Entrypoint..."

# Keep a recoverable copy before any additive schema synchronization. The
# database directory is a persistent host-mounted volume in docker-compose.
DATABASE_FILE="/app/prisma/data/prod.db"
if [ -f "$DATABASE_FILE" ]; then
  BACKUP_DIRECTORY="/app/prisma/data/backups"
  mkdir -p "$BACKUP_DIRECTORY"
  chmod 700 "$BACKUP_DIRECTORY"
  BACKUP_PASS="${BACKUP_ENCRYPTION_KEY:-${SETTINGS_ENCRYPTION_KEY:-${JWT_SECRET:-}}}"
  BACKUP_STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  if [ -n "$BACKUP_PASS" ]; then
    BACKUP_OUT="$BACKUP_DIRECTORY/prod-${BACKUP_STAMP}.db.enc"
    (
      umask 077
      export BACKUP_PASS
      openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt \
        -pass env:BACKUP_PASS -in "$DATABASE_FILE" -out "$BACKUP_OUT"
    )
    echo "Encrypted database backup created."
  else
    BACKUP_OUT="$BACKUP_DIRECTORY/prod-${BACKUP_STAMP}.db"
    (umask 077 && cp "$DATABASE_FILE" "$BACKUP_OUT")
    echo "Database backup created."
  fi
  # Retain only the 5 most recent startup backups to limit sensitive data sprawl.
  ls -1t "$BACKUP_DIRECTORY"/prod-* 2>/dev/null | tail -n +6 | while IFS= read -r old_backup; do
    [ -n "$old_backup" ] && rm -f "$old_backup"
  done
fi

# Initialize persistent B2B Portal database inside the mounted volume on first boot.
B2B_DATABASE_FILE="/app/prisma/data/b2b-portal.db"
export B2B_DATABASE_URL="${B2B_DATABASE_URL:-file:$B2B_DATABASE_FILE}"
if [ ! -f "$B2B_DATABASE_FILE" ] && [ -f "/app/prisma/b2b-portal.db" ]; then
  echo "Seeding persistent B2B Portal database into /app/prisma/data/b2b-portal.db..."
  (umask 077 && cp "/app/prisma/b2b-portal.db" "$B2B_DATABASE_FILE")
fi
if [ -f "$B2B_DATABASE_FILE" ]; then
  BACKUP_DIRECTORY="/app/prisma/data/backups"
  mkdir -p "$BACKUP_DIRECTORY"
  chmod 700 "$BACKUP_DIRECTORY"
  BACKUP_PASS="${BACKUP_ENCRYPTION_KEY:-${SETTINGS_ENCRYPTION_KEY:-${JWT_SECRET:-}}}"
  BACKUP_STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  if [ -n "$BACKUP_PASS" ]; then
    B2B_BACKUP_OUT="$BACKUP_DIRECTORY/b2b-portal-${BACKUP_STAMP}.db.enc"
    (
      umask 077
      export BACKUP_PASS
      openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt \
        -pass env:BACKUP_PASS -in "$B2B_DATABASE_FILE" -out "$B2B_BACKUP_OUT"
    )
    echo "Encrypted B2B Portal database backup created."
  else
    B2B_BACKUP_OUT="$BACKUP_DIRECTORY/b2b-portal-${BACKUP_STAMP}.db"
    (umask 077 && cp "$B2B_DATABASE_FILE" "$B2B_BACKUP_OUT")
    echo "B2B Portal database backup created."
  fi
  ls -1t "$BACKUP_DIRECTORY"/b2b-portal-* 2>/dev/null | tail -n +6 | while IFS= read -r old_backup; do
    [ -n "$old_backup" ] && rm -f "$old_backup"
  done
fi

# Apply additive Prisma changes. A destructive change now fails deployment
# instead of being silently accepted.
echo "Deploying Prisma Schema..."
npx prisma db push

echo "Deploying B2B Portal Prisma Schema..."
npx prisma db push --schema=prisma/b2b-portal.prisma

echo "Seeding production database..."
node scripts/seed-production-db.mjs

echo "Aligning B2B Agent List with B2B Partner Portal..."
node scripts/sync-b2b-portal-alignment.mjs

echo "Syncing University Catalog & Country Commercial Defaults into B2B Portal..."
node scripts/sync-b2b-portal-catalog.mjs

echo "Syncing Republic of Cyprus Active 5-University Partner Catalog (B2C + B2B 70% Share)..."
node scripts/sync-cyprus-active-5.mjs

echo "Syncing Greece Active 5-University Partner Catalog (B2C + B2B 70% Share)..."
node scripts/sync-greece-active-5.mjs

# Provision an independent per-boot revalidation secret when none is
# supplied via .env so cache warming never reuses JWT_SECRET.
if [ -z "${REVALIDATE_SECRET:-}" ]; then
  export REVALIDATE_SECRET="$(openssl rand -base64 36)"
fi

# The image is built without a database, so prerendered pages start empty.
# Once the server is up, re-render them from the live database (background).
node docker-warm-cache.mjs &

echo "Starting Next.js server..."
exec node server.js
