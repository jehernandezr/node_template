#!/bin/sh
# Entry point of the primary of the full emulator profile: it installs the server certificate and marks the extensions
# trusted, as RDS lets its master user create them, then runs the entry point of the image, which starts PostgreSQL
# with TLS as the compose command asks.
set -eu

/emulator/install-tls.sh
/emulator/trust-extensions.sh
exec docker-entrypoint.sh "$@"
