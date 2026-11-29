#!/usr/bin/env bash
# Builds the Flutter web app of an environment, compiled against the API of that environment.
# Usage: build-web.sh <environment>
# The API base URL is the api_base_url of the main region in environments/<environment>/common.tfvars, read
# through Terraform, the same URL the environment's identity issues tokens for. No source maps are built.
# Requires flutter pub get in front/ and terraform on the PATH (or TERRAFORM_BIN). DRY_RUN=1 prints the build.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

ENVIRONMENT="${1:?usage: build-web.sh <environment>}"
require_identifier "environment" "$ENVIRONMENT"

api_base_url="$(node "$SCRIPTS_DIR/web-release-cli.mjs" api-base-url "$ENVIRONMENT")"
log "Building the web app of $ENVIRONMENT against $api_base_url"

cd "$REPO_ROOT/front/apps/web"
run flutter build web --release "--dart-define=API_BASE_URL=$api_base_url"
