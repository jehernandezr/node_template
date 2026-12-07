#!/bin/sh
# Lets the master user of an instance create every extension the image ships, as RDS lets rds_superuser create the
# extensions it supports. PostgreSQL lets a role without superuser create an extension only when its control file
# marks it trusted, so each control file that does not say so is marked. It runs as root before the server starts.
set -eu

for control in "$(pg_config --sharedir)"/extension/*.control; do
  if ! grep -q '^trusted' "$control"; then
    echo 'trusted = true' >> "$control"
  fi
done
