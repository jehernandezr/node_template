#!/usr/bin/env bash
# Copies the artifacts of one service of a commit from the dev account into the account of the deploy role
# (ADR 0043): the image with crane copy, by the digest the manifest records, to <ECR_PREFIX>/<service>:sha-<commit>,
# and the Lambda package with aws s3 cp, after checking its SHA-256 against the manifest. What the target already
# holds is kept; verify-artifacts.sh then checks it before any apply. A package whose hash differs from the manifest
# stops the promotion before anything is uploaded.
# Usage: promote-service.sh <manifest.json> <service>
# Variables: SOURCE_REGISTRY (the dev registry host), SOURCE_ECR_PREFIX, SOURCE_ARTIFACTS_BUCKET, ECR_PREFIX,
# ARTIFACTS_BUCKET, AWS_REGION (required), ARTIFACTS_DIR (.artifacts), DRY_RUN=1 prints the copies and uploads.
# CRANE, refused without EMULATOR_STATE_DIR or inside GitHub Actions, names a command that copies like crane copy
# where the registry is not ECR (the emulator registry of backend/infra/emulator/runtime.json, ADR 0050).
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

MANIFEST="${1:?usage: promote-service.sh <manifest.json> <service>}"
SERVICE="${2:?usage: promote-service.sh <manifest.json> <service>}"
require_identifier "service" "$SERVICE"
: "${SOURCE_REGISTRY:?missing SOURCE_REGISTRY}"
: "${SOURCE_ECR_PREFIX:?missing SOURCE_ECR_PREFIX}"
: "${SOURCE_ARTIFACTS_BUCKET:?missing SOURCE_ARTIFACTS_BUCKET}"
: "${ECR_PREFIX:?missing ECR_PREFIX}"
: "${ARTIFACTS_BUCKET:?missing ARTIFACTS_BUCKET}"
: "${AWS_REGION:?missing AWS_REGION}"
require_real_path CRANE
ARTIFACTS_DIR="${ARTIFACTS_DIR:-$REPO_ROOT/.artifacts}"
CRANE="${CRANE:-crane}"

manifest_field() {
  node "$SCRIPTS_DIR/artifact-manifest-cli.mjs" field "$MANIFEST" "$SERVICE" "$1"
}

commit="$(node -e 'process.stdout.write(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).commit)' "$MANIFEST")"
digest="$(manifest_field digest)"
sha256="$(manifest_field sha256)"
key="$(manifest_field key)"
account="$(aws sts get-caller-identity --query Account --output text)"
registry="$account.dkr.ecr.$AWS_REGION.amazonaws.com"
tag="sha-$commit"

if ! aws ecr describe-images --repository-name "$ECR_PREFIX/$SERVICE" --image-ids "imageTag=$tag" >/dev/null 2>&1; then
  run "$CRANE" copy "$SOURCE_REGISTRY/$SOURCE_ECR_PREFIX/$SERVICE@$digest" "$registry/$ECR_PREFIX/$SERVICE:$tag"
fi

published="$(aws s3api head-object --bucket "$ARTIFACTS_BUCKET" --key "$key" \
  --query 'Metadata.sha256' --output text 2>/dev/null || true)"
if [[ -z "$published" || "$published" == "None" ]]; then
  local_zip="$ARTIFACTS_DIR/work/$SERVICE-$commit.zip"
  mkdir -p "$ARTIFACTS_DIR/work"
  aws s3 cp "s3://$SOURCE_ARTIFACTS_BUCKET/$key" "$local_zip" >&2
  copied="$(sha256sum "$local_zip" | cut -d' ' -f1)"
  if [[ "$copied" != "$sha256" ]]; then
    log "The dev package of $SERVICE for $commit has SHA-256 $copied, not the $sha256 of the manifest"
    exit 1
  fi
  run aws s3 cp "$local_zip" "s3://$ARTIFACTS_BUCKET/$key" --metadata "sha256=$sha256"
  rm -f "$local_zip"
fi
