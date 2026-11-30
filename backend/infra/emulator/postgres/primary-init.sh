#!/bin/sh
# Initialization of the primary of the full emulator profile, run once by the postgres image on an empty volume.
# It stands in for what RDS provides before the data stack bootstrap runs: the rds_iam and rds_replication roles
# the bootstrap grants, a replication role for the streaming replica, and client authentication that accepts any
# password for the service roles, as RDS Proxy and the replicas accept any valid IAM token. The master user keeps
# its password.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE rds_iam NOLOGIN;
CREATE ROLE rds_replication NOLOGIN;
CREATE ROLE emulator_replicator WITH REPLICATION LOGIN PASSWORD '$POSTGRES_PASSWORD';
SQL

{
  echo "host replication emulator_replicator all scram-sha-256"
  echo "host all $POSTGRES_USER all scram-sha-256"
  echo "host all all all trust"
  cat "$PGDATA/pg_hba.conf"
} > "$PGDATA/pg_hba.emulator"
mv "$PGDATA/pg_hba.emulator" "$PGDATA/pg_hba.conf"
