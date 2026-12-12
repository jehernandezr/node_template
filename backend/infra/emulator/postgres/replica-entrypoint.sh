#!/bin/sh
# Entry point of the streaming read replica of the full emulator profile: on an empty volume it clones the primary
# with pg_basebackup through its own replication slot, over TLS verified with the emulator CA, then runs PostgreSQL as
# a hot standby that serves TLS too, as an RDS read replica follows its source instance. The clone keeps the client
# authentication of the primary, so the replica also refuses a connection without TLS.
set -eu

until pg_isready -h "$EMULATOR_PRIMARY_HOST" -U "$POSTGRES_USER" >/dev/null 2>&1; do
  sleep 1
done

/emulator/install-tls.sh

if [ ! -s "$PGDATA/PG_VERSION" ]; then
  PGPASSWORD="$POSTGRES_PASSWORD" pg_basebackup \
    -d "host=$EMULATOR_PRIMARY_HOST user=emulator_replicator sslmode=verify-full sslrootcert=/emulator/tls/ca.pem" \
    -D "$PGDATA" -R -X stream -C -S "$EMULATOR_REPLICATION_SLOT"
  chmod 700 "$PGDATA"
fi

exec postgres -c hot_standby=on -c shared_buffers=64MB -c max_connections=400 -c ssl=on \
  -c ssl_cert_file=/var/lib/postgresql/tls/server.pem -c ssl_key_file=/var/lib/postgresql/tls/server.key
