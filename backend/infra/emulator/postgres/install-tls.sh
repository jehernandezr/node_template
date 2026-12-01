#!/bin/sh
# Installs the server certificate of the full emulator profile for PostgreSQL. The emulator mounts its certificate and
# key read-only under /emulator/tls; PostgreSQL only reads a key that its own user owns and nobody else can read, so
# the pair is copied to /var/lib/postgresql/tls with that owner and mode. It runs as root for the primary and as the
# postgres user for the replica.
set -eu

target=/var/lib/postgresql/tls
mkdir -p "$target"
cp /emulator/tls/server.pem /emulator/tls/server.key "$target/"
if [ "$(id -u)" = 0 ]; then
  chown -R postgres:postgres "$target"
fi
chmod 600 "$target/server.key"
