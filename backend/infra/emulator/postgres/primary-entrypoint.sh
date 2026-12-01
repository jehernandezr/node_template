#!/bin/sh
# Entry point of the primary of the full emulator profile: it installs the server certificate, then runs the entry
# point of the image, which starts PostgreSQL with TLS as the compose command asks.
set -eu

/emulator/install-tls.sh
exec docker-entrypoint.sh "$@"
