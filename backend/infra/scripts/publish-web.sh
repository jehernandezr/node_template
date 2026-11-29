#!/usr/bin/env bash
# Uploads the built web app to the web bucket of the environment and invalidates CloudFront (ADR 0045).
# Usage: publish-web.sh <environment>
# Variables: NAME_PREFIX and AWS_REGION (required); WEB_BUILD_DIR, the build folder (front/apps/web/build/web by
# default, from build-web.sh). A file whose name carries a content hash goes up immutable, every other file
# no-cache, and the entry points last. Source maps are never uploaded, and those an earlier release left are
# removed. Nothing else is deleted: each object the new release no longer has is tagged web-release=stale, and the
# bucket lifecycle removes it 30 days later. If CloudFront has no distribution for the bucket, it ends without
# invalidating. DRY_RUN=1 reads the bucket and prints the writes.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

ENVIRONMENT="${1:?usage: publish-web.sh <environment>}"
require_identifier "environment" "$ENVIRONMENT"
: "${NAME_PREFIX:?missing NAME_PREFIX}"
: "${AWS_REGION:?missing AWS_REGION}"
cd "$REPO_ROOT"

readonly STALE_TAG_KEY="web-release"
readonly STALE_TAG_VALUE="stale"
cli="$SCRIPTS_DIR/web-release-cli.mjs"

web_dir="${WEB_BUILD_DIR:-$REPO_ROOT/front/apps/web/build/web}"
if [[ ! -d "$web_dir" ]]; then
  log "$web_dir does not exist: run build-web.sh $ENVIRONMENT first"
  exit 1
fi

account="$(aws sts get-caller-identity --query Account --output text)"
bucket="$NAME_PREFIX-web-$account"
log "Publishing the web app of $ENVIRONMENT to s3://$bucket"

uploads="$(node "$cli" uploads "$web_dir")"
while IFS=$'\t' read -r -a group; do
  [[ ${#group[@]} -gt 1 ]] || continue
  includes=()
  for key in "${group[@]:1}"; do
    includes+=(--include "$key")
  done
  run aws s3 cp "$web_dir" "s3://$bucket" --recursive --exclude '*' "${includes[@]}" \
    --cache-control "${group[0]}"
done <<< "$uploads"

keys="$(aws s3api list-objects-v2 --bucket "$bucket" --query 'Contents[].Key' --output json)"

source_maps="$(printf '%s' "$keys" | node "$cli" source-maps)"
while IFS= read -r key; do
  [[ -n "$key" ]] || continue
  run aws s3 rm "s3://$bucket/$key"
done <<< "$source_maps"

stale="$(printf '%s' "$keys" | node "$cli" stale "$web_dir" "$bucket")"
while IFS=$'\t' read -r key source; do
  [[ -n "$key" ]] || continue
  tag="$(aws s3api get-object-tagging --bucket "$bucket" --key "$key" \
    --query "TagSet[?Key=='$STALE_TAG_KEY'].Value | [0]" --output text)"
  [[ "$tag" != "$STALE_TAG_VALUE" ]] || continue
  run aws s3api copy-object --bucket "$bucket" --key "$key" --copy-source "$source" \
    --metadata-directive COPY --tagging-directive REPLACE --tagging "$STALE_TAG_KEY=$STALE_TAG_VALUE"
done <<< "$stale"

distribution="$(aws cloudfront list-distributions \
  --query "DistributionList.Items[?contains(Origins.Items[].DomainName, '$bucket.s3.$AWS_REGION.amazonaws.com')].Id | [0]" \
  --output text)"

if [[ -z "$distribution" || "$distribution" == "None" ]]; then
  log "No CloudFront distribution points to $bucket: nothing to invalidate"
  exit 0
fi

run aws cloudfront create-invalidation --distribution-id "$distribution" --paths '/*'
