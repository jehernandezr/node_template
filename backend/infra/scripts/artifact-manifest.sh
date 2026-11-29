#!/usr/bin/env bash
# Prints the manifest of a commit already published in the account of the role (ADR 0043), read from its ECR
# repositories and artifacts bucket: the digest of each image tagged sha-<commit> and the sha256 metadata of each
# package. A rollback uses it, because the commit it returns to was deployed to that environment before. Every
# service folder of the environment must have both artifacts.
# Usage: artifact-manifest.sh <environment> <commit>
# Variables: ECR_PREFIX, ARTIFACTS_BUCKET (required), TF_ROOT (the Terraform tree of that commit), ARTIFACTS_DIR.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

ENVIRONMENT="${1:?usage: artifact-manifest.sh <environment> <commit>}"
COMMIT="${2:?usage: artifact-manifest.sh <environment> <commit>}"
require_identifier "environment" "$ENVIRONMENT"
: "${ECR_PREFIX:?missing ECR_PREFIX}"
: "${ARTIFACTS_BUCKET:?missing ARTIFACTS_BUCKET}"
ARTIFACTS_DIR="${ARTIFACTS_DIR:-$REPO_ROOT/.artifacts}"
entries="$ARTIFACTS_DIR/rollback-entries"
rm -rf "$entries"
mkdir -p "$entries"

for dir in "$TF_ROOT/environments/$ENVIRONMENT/services"/*/; do
  service="$(basename "$dir")"
  require_identifier "service" "$service"
  digest="$(aws ecr describe-images --repository-name "$ECR_PREFIX/$service" --image-ids "imageTag=sha-$COMMIT" \
    --query 'imageDetails[0].imageDigest' --output text)"
  sha256="$(aws s3api head-object --bucket "$ARTIFACTS_BUCKET" --key "lambda/$service/$COMMIT.zip" \
    --query 'Metadata.sha256' --output text)"
  printf '{"digest":"%s","sha256":"%s"}\n' "$digest" "$sha256" > "$entries/$service.json"
done
node "$SCRIPTS_DIR/artifact-manifest-cli.mjs" merge "$COMMIT" "$entries"
