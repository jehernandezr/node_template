#!/usr/bin/env bash
# Checks, before any apply, that the account of the deploy role holds exactly the artifacts of the manifest
# (ADR 0043): for each service, the image tagged sha-<commit> has the manifest digest and the package
# lambda/<service>/<commit>.zip has its SHA-256. A mismatch or a missing artifact stops the deploy. For each service
# it writes $ARTIFACTS_DIR/<service>.env with TF_VAR_image (pinned by digest) and TF_VAR_lambda_package (pinned by
# object version), which deploy-environment.sh loads before planning the service stack.
# Usage: verify-artifacts.sh <manifest.json>
# The preview of a promotion runs before the copy, so with ALLOW_MISSING=1 an artifact the account does not hold yet
# is accepted and its variables name the digest and package it will hold; a different one still stops the run.
# Variables: ECR_PREFIX, ARTIFACTS_BUCKET, AWS_REGION (required), ARTIFACTS_DIR (.artifacts), ALLOW_MISSING.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

MANIFEST="${1:?usage: verify-artifacts.sh <manifest.json>}"
: "${ECR_PREFIX:?missing ECR_PREFIX}"
: "${ARTIFACTS_BUCKET:?missing ARTIFACTS_BUCKET}"
: "${AWS_REGION:?missing AWS_REGION}"
ARTIFACTS_DIR="${ARTIFACTS_DIR:-$REPO_ROOT/.artifacts}"
CLI="$SCRIPTS_DIR/artifact-manifest-cli.mjs"

commit="$(node -e 'process.stdout.write(JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8")).commit)' "$MANIFEST")"
account="$(aws sts get-caller-identity --query Account --output text)"
registry="$account.dkr.ecr.$AWS_REGION.amazonaws.com"
services="$(node "$CLI" services "$MANIFEST")"
mkdir -p "$ARTIFACTS_DIR"

for service in $services; do
  expected_digest="$(node "$CLI" field "$MANIFEST" "$service" digest)"
  expected_sha256="$(node "$CLI" field "$MANIFEST" "$service" sha256)"
  key="$(node "$CLI" field "$MANIFEST" "$service" key)"
  digest="$(aws ecr describe-images --repository-name "$ECR_PREFIX/$service" --image-ids "imageTag=sha-$commit" \
    --query 'imageDetails[0].imageDigest' --output text 2>/dev/null || true)"
  if [[ "${ALLOW_MISSING:-0}" == "1" && ( -z "$digest" || "$digest" == "None" ) ]]; then
    digest="$expected_digest"
  fi
  if [[ "$digest" != "$expected_digest" ]]; then
    log "Digest mismatch for $service: $ECR_PREFIX/$service:sha-$commit is '$digest', the manifest says $expected_digest"
    exit 1
  fi
  sha256="$(aws s3api head-object --bucket "$ARTIFACTS_BUCKET" --key "$key" \
    --query 'Metadata.sha256' --output text 2>/dev/null || true)"
  version=""
  if [[ "${ALLOW_MISSING:-0}" == "1" && ( -z "$sha256" || "$sha256" == "None" ) ]]; then
    sha256="$expected_sha256"
  elif [[ "$sha256" != "$expected_sha256" ]]; then
    log "Package mismatch for $service: s3://$ARTIFACTS_BUCKET/$key has SHA-256 '$sha256', the manifest says $expected_sha256"
    exit 1
  else
    version="$(aws s3api head-object --bucket "$ARTIFACTS_BUCKET" --key "$key" --query VersionId --output text)"
  fi
  node "$CLI" variables "$MANIFEST" "$service" "$registry" "$ECR_PREFIX" "$ARTIFACTS_BUCKET" "$version" \
    > "$ARTIFACTS_DIR/$service.env"
done
log "The artifacts of $commit match the manifest"
