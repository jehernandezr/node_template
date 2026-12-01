#!/bin/sh
# Initialization of the primary of the full emulator profile, run once by the postgres image on an empty volume.
# It stands in for what RDS provides before the data stack bootstrap runs: the rds_iam and rds_replication roles
# the bootstrap grants, a replication role for the streaming replica, and client authentication that accepts any
# password for the service roles, as RDS Proxy and the replicas accept any valid IAM token. The master user keeps
# its password. Every TCP connection must use TLS, as rds.force_ssl=1 and RDS Proxy require; the local socket the
# emulator tooling uses inside the container stays as the image sets it.
set -eu

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres <<SQL
CREATE ROLE rds_iam NOLOGIN;
CREATE ROLE rds_replication NOLOGIN;
CREATE ROLE emulator_replicator WITH REPLICATION LOGIN PASSWORD '$POSTGRES_PASSWORD';
SQL

{
  echo "hostnossl all all all reject"
  echo "hostnossl replication all all reject"
  echo "hostssl replication emulator_replicator all scram-sha-256"
  echo "hostssl all $POSTGRES_USER all scram-sha-256"
  echo "hostssl all all all trust"
  cat "$PGDATA/pg_hba.conf"
} > "$PGDATA/pg_hba.emulator"
mv "$PGDATA/pg_hba.emulator" "$PGDATA/pg_hba.conf"
