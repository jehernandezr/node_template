#!/usr/bin/env bash
# Deploys one environment from its saved plans, in the order of ADR 0043. The pipeline runs it; it is the only
# place that orders the stacks, the one-off tasks and the checks.
#   deploy-environment.sh <environment> preview   # plans every stack read-only and keeps <label>.changes.json in
#                                                 # PREVIEW_DIR, for the reviewers and for the deploy job
#   deploy-environment.sh <environment> deploy    # plans and applies each stack from its own saved plan
#   deploy-environment.sh <environment> rollback  # the same for the service stacks only, with the rollback commit
#   deploy-environment.sh <environment> rollback-preview  # the preview of that rollback
# Every mode checks the artifacts of MANIFEST first (verify-artifacts.sh) and stops on a mismatch before any plan or
# apply; a preview also accepts artifacts a promotion has not copied yet. A deploy applies global (only when its plan changes something), network, platform, data, messaging and
# edge, then each service in the order of the folder names under environments/<environment>/services: service-base,
# for a service whose service-base has a signing_keys_task the signing-keys task while the key container is empty,
# the migrate task, the service stack, and the ECS stability and target health checks. After the last service it
# writes fresh values to the smoke account secret (outside prod, where service-base creates it), runs the seed task
# of the service that has a seed_task, and runs the deploy-smoke suite against the api_base_url of edge. Each
# service's one-off tasks and settings come from its service-base outputs after its apply. A rollback skips global to
# edge, service-base, migrate and seed, and runs the suite with the smoke account the secret already holds.
# Variables: MANIFEST (the artifact manifest), ECR_PREFIX, ARTIFACTS_BUCKET, AWS_REGION (required), PREVIEW_DIR
# (required: where preview writes and what deploy and rollback check against), PLAN_DIR, ARTIFACTS_DIR, SMOKE=0
# skips the suite, TF_ROOT (in a rollback, the Terraform tree of the rollback commit), DRY_RUN=1 prints every write
# (apply, one-off task, secret, suite) instead of running it while the reads still run.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

ENVIRONMENT="${1:?usage: deploy-environment.sh <environment> <preview|deploy|rollback-preview|rollback>}"
MODE="${2:?usage: deploy-environment.sh <environment> <preview|deploy|rollback-preview|rollback>}"
require_identifier "environment" "$ENVIRONMENT"
case "$MODE" in
  preview) PLAN_ONLY=1 SERVICES_ONLY=0 ;;
  deploy) PLAN_ONLY=0 SERVICES_ONLY=0 ;;
  rollback-preview) PLAN_ONLY=1 SERVICES_ONLY=1 ;;
  rollback) PLAN_ONLY=0 SERVICES_ONLY=1 ;;
  *)
    log "Unknown mode: $MODE"
    exit 2
    ;;
esac
: "${MANIFEST:?missing MANIFEST}"
: "${ECR_PREFIX:?missing ECR_PREFIX}"
: "${ARTIFACTS_BUCKET:?missing ARTIFACTS_BUCKET}"
: "${AWS_REGION:?missing AWS_REGION}"
: "${PREVIEW_DIR:?missing PREVIEW_DIR}"
ARTIFACTS_DIR="${ARTIFACTS_DIR:-$REPO_ROOT/.artifacts}"
export ENV="$ENVIRONMENT" ARTIFACTS_DIR
if ((PLAN_ONLY)); then
  export READ_ONLY=1 PLAN_DIR="$PREVIEW_DIR"
  unset PREVIEW_DIR
else
  export PREVIEW_DIR PLAN_DIR="${PLAN_DIR:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}/terraform-plans/$ENVIRONMENT}"
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
deploy_aws="$SCRIPTS_DIR/deploy-aws.sh"

# $1: stack folder, $2: values folder. Prints terraform output -json of the applied stack.
stack_outputs() {
  terraform -chdir="$TF_ROOT/stacks/$1" init -input=false -reconfigure \
    -backend-config="$TF_ROOT/environments/$ENVIRONMENT/$2/backend.tfvars" >/dev/null
  terraform -chdir="$TF_ROOT/stacks/$1" output -json
}

# $1: file with terraform output -json, $2: output name. Prints its value as JSON, or nothing when it is null.
output_value() {
  json_get "$(cat "$1")" "o['$2'] && o['$2'].value"
}

# Plans one stack and, outside the preview, applies the saved plan. A preview plan that fails, as on a first deploy
# whose upstream stacks have no state yet, is recorded as not planned with no listed change, so the deploy stops on
# any destroy of that stack.
plan_and_apply() {
  if ((PLAN_ONLY)); then
    if ! "$deploy_aws" plan "$@"; then
      local label=$1
      case "$1" in
        service-base) label="services-$2-base" ;;
        service) label="services-$2" ;;
      esac
      printf '{"changes":[],"unplanned":true}\n' > "$PLAN_DIR/$label.changes.json"
      local note
      note="$(printf '### %s %s\n\nNot planned: the plan failed, see the job log. The deploy stops on any destroy of this stack.\n' \
        "$ENVIRONMENT" "$*")"
      if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
        printf '%s\n' "$note" >> "$GITHUB_STEP_SUMMARY"
      else
        log "$note"
      fi
    fi
    return 0
  fi
  "$deploy_aws" plan "$@"
  "$deploy_aws" apply "$@"
}

load_artifacts() {
  set -a
  # shellcheck disable=SC1090
  source "$ARTIFACTS_DIR/$1.env"
  set +a
}

# $1: service, $2: file with the service-base outputs.
wait_until_stable() {
  local service=$1 cluster names target_groups group unhealthy
  stack_outputs service "services/$service" > "$work/$service.service.json"
  names="$(json_get "$(cat "$work/$service.service.json")" \
    "Object.values((o.ecs_services && o.ecs_services.value) || {}).map((s) => s.name).join(' ')")"
  [[ -z "$names" ]] && return 0
  cluster="$(json_get "$(cat "$2")" "o.migrate_task.value.cluster_arn")"
  # shellcheck disable=SC2086
  aws ecs wait services-stable --cluster "$cluster" --services $names
  target_groups="$(json_get "$(cat "$work/$service.service.json")" \
    "Object.values(o.ecs_services.value).map((s) => s.target_group_arn).filter(Boolean).join(' ')")"
  for group in $target_groups; do
    # shellcheck disable=SC2016
    unhealthy="$(aws elbv2 describe-target-health --target-group-arn "$group" \
      --query 'length(TargetHealthDescriptions[?TargetHealth.State!=`healthy`])' --output text)"
    if [[ "$unhealthy" != "0" ]]; then
      log "$service has $unhealthy targets that are not healthy in $group"
      exit 1
    fi
  done
}

# $1: file with the service-base outputs, $2: output name, $3: kind, $4: service.
run_task() {
  output_value "$1" "$2" > "$work/$4.$3.json"
  "$SCRIPTS_DIR/run-one-off-task.sh" "$work/$4.$3.json" "$3" "$ECR_PREFIX-$4-$3" "${TF_VAR_image:?missing TF_VAR_image}"
}

signing_keys_missing() {
  local secret versions
  secret="$(json_get "$(cat "$1")" "o.signing_keys_task.value.environment.IDENTITY_SIGNING_KEYS_SECRET_ARN")"
  versions="$(aws secretsmanager list-secret-version-ids --secret-id "$secret" \
    --query 'length(Versions)' --output text)"
  [[ "$versions" == "0" ]]
}

write_smoke_account() {
  local file="$work/smoke-account.json"
  (umask 077 && node "$SCRIPTS_DIR/smoke-account-cli.mjs" > "$file")
  run aws secretsmanager put-secret-value --secret-id "$1" --secret-string "file://$file"
  rm -f "$file"
}

run_smoke() {
  local secret=$1 base_url account
  stack_outputs edge edge > "$work/edge.json"
  base_url="$(output_value "$work/edge.json" api_base_url)"
  if [[ -z "$base_url" ]]; then
    log "The edge stack of $ENVIRONMENT has no api_base_url: the suite cannot run"
    exit 1
  fi
  if is_dry; then
    dry_text "pnpm nx run deploy-smoke:run with SMOKE_BASE_URL=$base_url and SMOKE_ACCOUNT from $secret"
    return 0
  fi
  account="$(aws secretsmanager get-secret-value --secret-id "$secret" --query SecretString --output text)"
  SMOKE_BASE_URL="$base_url" SMOKE_ACCOUNT="$account" pnpm nx run deploy-smoke:run
}

ALLOW_MISSING="$PLAN_ONLY" "$SCRIPTS_DIR/verify-artifacts.sh" "$MANIFEST"

if ((!SERVICES_ONLY)); then
  for stack in $("$deploy_aws" stacks); do
    if ((PLAN_ONLY)); then
      plan_and_apply "$stack"
      continue
    fi
    "$deploy_aws" plan "$stack"
    if [[ "$stack" == global && "$(node "$SCRIPTS_DIR/plan-changes-cli.mjs" count "$PLAN_DIR/global.changes.json")" == "0" ]]; then
      log "global has no changes: not applied"
      rm -f "$PLAN_DIR/global.tfplan"
      continue
    fi
    "$deploy_aws" apply "$stack"
  done
fi

smoke_secret=""
seed_outputs=""
seed_service=""
for dir in "$TF_ROOT/environments/$ENVIRONMENT/services"/*/; do
  service="$(basename "$dir")"
  require_identifier "service" "$service"
  load_artifacts "$service"

  if ((SERVICES_ONLY)); then
    plan_and_apply service "$service"
    if ((!PLAN_ONLY)); then
      stack_outputs service-base "services/$service/base" > "$work/$service.base.json"
      wait_until_stable "$service" "$work/$service.base.json"
      smoke_secret="${smoke_secret:-$(output_value "$work/$service.base.json" smoke_account_secret_arn)}"
    fi
    continue
  fi

  if ((PLAN_ONLY)); then
    plan_and_apply service-base "$service"
    plan_and_apply service "$service"
    continue
  fi

  plan_and_apply service-base "$service"
  stack_outputs service-base "services/$service/base" > "$work/$service.base.json"
  if [[ -n "$(output_value "$work/$service.base.json" signing_keys_task)" ]] && signing_keys_missing "$work/$service.base.json"; then
    run_task "$work/$service.base.json" signing_keys_task signing-keys "$service"
  fi
  run_task "$work/$service.base.json" migrate_task migrate "$service"
  plan_and_apply service "$service"
  wait_until_stable "$service" "$work/$service.base.json"

  smoke_secret="${smoke_secret:-$(output_value "$work/$service.base.json" smoke_account_secret_arn)}"
  if [[ -n "$(output_value "$work/$service.base.json" seed_task)" ]]; then
    seed_service="$service"
    seed_outputs="$work/$service.base.json"
  fi
done

if ((PLAN_ONLY)); then
  rm -f "$PLAN_DIR"/*.tfplan
  log "$ENVIRONMENT: $MODE written to $PLAN_DIR"
  exit 0
fi

if [[ "$MODE" == deploy ]]; then
  if [[ -n "$smoke_secret" ]]; then
    write_smoke_account "$smoke_secret"
  fi
  if [[ -n "$seed_service" ]]; then
    load_artifacts "$seed_service"
    run_task "$seed_outputs" seed_task seed "$seed_service"
  fi
fi

if [[ "${SMOKE:-1}" == "1" && -n "$smoke_secret" ]]; then
  run_smoke "$smoke_secret"
fi
log "$ENVIRONMENT: $MODE done"
