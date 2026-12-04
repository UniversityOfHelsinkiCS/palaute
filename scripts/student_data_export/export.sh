#!/bin/bash
# Usage: scripts/student_data_export/export.sh <student number> [YYYYMMDD, default latest backup]

set -euo pipefail

STUDENT_NUMBER=${1:?student number required}
PROJECT_ROOT=$(dirname "$(dirname "$(dirname "$(realpath "$0")")")")
OUT_DIR=$PROJECT_ROOT/private/student_data_export
CONTAINER=norppa_student_export_db
S3_CONF=~/.s3cfg

cleanup() {
  docker rm -f -v "$CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

if [ -n "${2:-}" ]; then
  BACKUP="s3://psyduck/norppa/norppa_$2.sql.gz"
else
  BACKUP=$(s3cmd -c "$S3_CONF" ls s3://psyduck/norppa/ | awk '{print $4}' | grep '\.sql\.gz$' | sort | tail -1)
fi
BACKUP_DATE=$(basename "$BACKUP" | grep -oE '[0-9]{8}')
echo "Using $BACKUP"

cleanup
docker run -d --name "$CONTAINER" -e POSTGRES_PASSWORD=postgres -p 127.0.0.1::5432 postgres:15.8 >/dev/null
# The image's init server listens only on the socket, so wait for TCP
for _ in {1..60}; do
  docker exec "$CONTAINER" pg_isready -q -h 127.0.0.1 -U postgres && break
  sleep 1
done

echo "Restoring (streamed, nothing written outside the container)"
s3cmd -c "$S3_CONF" get "$BACKUP" - | docker exec -i "$CONTAINER" sh -c 'gunzip | psql -q -U postgres -o /dev/null 2>/dev/null'

PORT=$(docker port "$CONTAINER" 5432 | head -1 | awk -F: '{print $NF}')
mkdir -p "$OUT_DIR"
OUT_FILE=$OUT_DIR/${STUDENT_NUMBER}_${BACKUP_DATE}.pdf

cd "$PROJECT_ROOT"
DATABASE_URL="postgres://postgres:postgres@127.0.0.1:$PORT/postgres" \
  npx tsx scripts/student_data_export/export.ts "$STUDENT_NUMBER" "$BACKUP_DATE" "$OUT_FILE"

echo "Wrote $OUT_FILE"
