#!/usr/bin/env bash
# Builds the artifacts of one service once per commit and publishes them to the dev account (ADR 0043): the ARM64
# image, pushed to <ECR_PREFIX>/<service> with the immutable tag sha-<commit>, and the Lambda package, uploaded to
# lambda/<service>/<commit>.zip with its SHA-256 as the sha256 metadata. Both come from service.Dockerfile, the
# package from its lambda stage. An image or package already published for the commit is kept; a package whose
# hash differs stops the build. Writes $ARTIFACTS_DIR/entries/<service>.json with the digest and the hash, which
# artifact-manifest-cli.mjs merges into the manifest the deploy checks before any apply.
# Usage: publish-service.sh <service>
# Variables: ECR_PREFIX, ARTIFACTS_BUCKET, AWS_REGION (required), GIT_SHA (HEAD by default), ARTIFACTS_DIR
# (.artifacts), DRY_RUN=1 prints the build, push and upload instead of running them.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

SERVICE="${1:?usage: publish-service.sh <service>}"
require_identifier "service" "$SERVICE"
: "${ECR_PREFIX:?missing ECR_PREFIX}"
: "${ARTIFACTS_BUCKET:?missing ARTIFACTS_BUCKET}"
: "${AWS_REGION:?missing AWS_REGION}"
cd "$REPO_ROOT"
GIT_SHA="${GIT_SHA:-$(git rev-parse HEAD)}"
ARTIFACTS_DIR="${ARTIFACTS_DIR:-$REPO_ROOT/.artifacts}"
PLATFORM="linux/arm64"

account="$(aws sts get-caller-identity --query Account --output text)"
registry="$account.dkr.ecr.$AWS_REGION.amazonaws.com"
repository="$ECR_PREFIX/$SERVICE"
tag="sha-$GIT_SHA"
key="lambda/$SERVICE/$GIT_SHA.zip"
work_dir="$ARTIFACTS_DIR/work/$SERVICE"
zip_file="$ARTIFACTS_DIR/work/$SERVICE-$GIT_SHA.zip"

run pnpm nx run "$SERVICE:build"

if ! aws ecr describe-images --repository-name "$repository" --image-ids "imageTag=$tag" >/dev/null 2>&1; then
  if is_dry; then
    dry_text "aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $registry"
  else
    aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "$registry"
  fi
  run docker build -f backend/infra/scripts/service.Dockerfile --platform "$PLATFORM" \
    --build-arg "SERVICE=$SERVICE" -t "$registry/$repository:$tag" .
  run docker push "$registry/$repository:$tag"
fi
digest="$(aws ecr describe-images --repository-name "$repository" --image-ids "imageTag=$tag" \
  --query 'imageDetails[0].imageDigest' --output text)"

mkdir -p "$work_dir"
run docker build -f backend/infra/scripts/service.Dockerfile --platform "$PLATFORM" \
  --build-arg "SERVICE=$SERVICE" --target lambda --output "type=local,dest=$work_dir" .
(cd "$work_dir" && run zip -qr "$zip_file" .)
sha256="$(sha256sum "$zip_file" | cut -d' ' -f1)"

published="$(aws s3api head-object --bucket "$ARTIFACTS_BUCKET" --key "$key" \
  --query 'Metadata.sha256' --output text 2>/dev/null || true)"
if [[ -z "$published" || "$published" == "None" ]]; then
  run aws s3 cp "$zip_file" "s3://$ARTIFACTS_BUCKET/$key" --metadata "sha256=$sha256"
elif [[ "$published" != "$sha256" ]]; then
  log "s3://$ARTIFACTS_BUCKET/$key already holds another package of $SERVICE for $GIT_SHA"
  exit 1
fi
rm -rf "$work_dir" "$zip_file"

mkdir -p "$ARTIFACTS_DIR/entries"
printf '{"digest":"%s","sha256":"%s"}\n' "$digest" "$sha256" > "$ARTIFACTS_DIR/entries/$SERVICE.json"
log "Artifacts of $SERVICE for $GIT_SHA: $digest, package $sha256"
