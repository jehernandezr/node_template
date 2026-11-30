#!/bin/sh
# Entry point of the streaming read replica of the full emulator profile: on an empty volume it clones the primary
# with pg_basebackup through its own replication slot, then runs PostgreSQL as a hot standby, as an RDS read
# replica follows its source instance.
set -eu

until pg_isready -h "$EMULATOR_PRIMARY_HOST" -U "$POSTGRES_USER" >/dev/null 2>&1; do
  sleep 1
done

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  PGPASSWORD="$POSTGRES_PASSWORD" pg_basebackup -h "$EMULATOR_PRIMARY_HOST" -U emulator_replicator \
    -D "$PGDATA" -R -X stream -C -S "$EMULATOR_REPLICATION_SLOT"
  chmod 700 "$PGDATA"
fi

exec postgres -c hot_standby=on -c shared_buffers=64MB
