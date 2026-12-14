#!/usr/bin/env bash
# Deploys one environment from its saved plans, in the pipeline order. The pipeline runs it; it is the only
# place that orders the stacks, the one-off tasks and the checks.
#   deploy-environment.sh <environment> preview   # plans every stack read-only and keeps <label>.changes.json in
#                                                 # PREVIEW_DIR, for the reviewers and for the deploy job
#   deploy-environment.sh <environment> deploy    # plans and applies each stack from its own saved plan
#   deploy-environment.sh <environment> rollback  # the same for the service stacks only, with the rollback commit
#   deploy-environment.sh <environment> rollback-preview  # the preview of that rollback
# Every mode checks the artifacts of MANIFEST first (verify-artifacts.sh) and stops on a mismatch before any plan or
# apply; a preview also accepts artifacts a promotion has not copied yet. A deploy applies global (only when its plan
# changes something), network, platform, data, messaging and edge, then each service in the order of the folder
# names under environments/<environment>/services: service-base, each before_migrate task of its one_off_tasks
# output while a secret it fills has no version, the migrate task, the service stack, and the ECS stability and
# target health checks. After the last service it runs each after_services task of one_off_tasks, service by
# service in the same order, and, outside prod, where platform
# outputs the test inbox, the deploy-smoke suite against the api_base_url of edge: it signs up a new account and reads
# its emails from that inbox. Each service's one-off tasks and settings come from its service-base outputs after its
# apply. A rollback skips global to edge, service-base, migrate and the one-off tasks, and runs the suite.
# A preview plan may fail only when a stack it reads is not applied yet: on a first deploy, when that stack has no
# state, or when an earlier shared stack, or the service's own service-base, has changes in this same preview. The
# preview records such a stack as not planned, with 'waits for <stack>' in the second case, and lists it at the top
# of the job summary; any other failed plan stops the preview. A deploy plans a stack that waited for another one
# after that one is applied and applies it only when its plan destroys or replaces nothing. It stops before any
# other stack the preview did not plan once that stack has a state.
# Variables: MANIFEST (the artifact manifest), ECR_PREFIX, ARTIFACTS_BUCKET, AWS_REGION (required), PREVIEW_DIR
# (required: where preview writes and what deploy and rollback check against), PLAN_DIR, ARTIFACTS_DIR, SMOKE=0
# skips the suite, PARALLEL_SERVICES=1 deploys the services of a deploy at the same time (never while Terraform runs
# are recorded: a recording reads one log in order), TF_ROOT (in a rollback, the Terraform tree of the rollback
# commit), DRY_RUN=1 prints every write (apply, one-off task, suite) instead of running it while the reads still run.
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
PARALLEL_SERVICES="${PARALLEL_SERVICES:-0}"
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

# $1: values folder. Succeeds when the state object of that stack exists; stops on any answer but not found.
state_exists() {
  local backend="$TF_ROOT/environments/$ENVIRONMENT/$1/backend.tfvars" bucket key region answer
  bucket="$(backend_value "$backend" bucket)"
  key="$(backend_value "$backend" key)"
  region="$(backend_value "$backend" region)"
  if answer="$(aws s3api head-object --bucket "$bucket" --key "$key" --region "$region" 2>&1)"; then
    return 0
  fi
  if [[ "$answer" == *"Not Found"* || "$answer" == *"(404)"* ]]; then
    return 1
  fi
  log "Cannot read the state $bucket/$key: $answer"
  exit 1
}

# $1: 1 when a stack this one reads has no state yet, $2: the first stack it reads that has changes in this preview,
# or empty, $3: label, then the deploy-aws.sh plan arguments. A plan that fails while a stack it reads has no state
# yet, as on a first deploy, or has changes this deploy applies first, is recorded as not planned; any other failed
# plan stops the preview.
preview_plan() {
  local upstream_missing=$1 pending=$2 label=$3
  shift 3
  if "$deploy_aws" plan "$@"; then
    return 0
  fi
  if ((upstream_missing)); then
    printf '{"changes":[],"unplanned":true}\n' > "$PLAN_DIR/$label.changes.json"
    unplanned+=("$*")
    return 0
  fi
  if [[ -n "$pending" ]]; then
    printf '{"changes":[],"unplanned":true,"waitsFor":"%s"}\n' "$pending" > "$PLAN_DIR/$label.changes.json"
    unplanned+=("$*: waits for $pending")
    return 0
  fi
  log "The plan of $* failed although every stack it reads has a state and no change in this preview: the preview stops"
  exit 1
}

# $1: label. Succeeds when the preview planned that stack and its plan changes something.
previewed_changes() {
  local changes="$PLAN_DIR/$1.changes.json"
  [[ -f "$changes" && "$(node "$SCRIPTS_DIR/plan-changes-cli.ts" count "$changes")" != "0" ]]
}

# Puts the stacks the preview could not plan at the top of the job summary, before the plans.
summarize_unplanned() {
  ((${#unplanned[@]})) || return 0
  local note="$work/unplanned.md" stack
  {
    printf '## Not planned in %s\n\n' "$ENVIRONMENT"
    printf 'A stack these plans read has no state yet, or has changes the deploy applies first. The deploy plans each of them after the stacks before it: one that waits for a stack is applied only if its plan destroys or replaces nothing, and any other is created without a reviewed plan, stopping if it has a state by then.\n\n'
    for stack in "${unplanned[@]}"; do
      printf -- '- %s\n' "$stack"
    done
    printf '\n'
  } > "$note"
  if [[ -z "${GITHUB_STEP_SUMMARY:-}" ]]; then
    log "$(cat "$note")"
    return 0
  fi
  cat "$GITHUB_STEP_SUMMARY" >> "$note"
  cat "$note" > "$GITHUB_STEP_SUMMARY"
}

# $1: label, $2: values folder. Stops before planning a stack that the preview did not plan when its state exists:
# its changes would be applied without a review. A stack that waited for another one goes on, and its apply stops on
# any destroy or replace, which its empty preview does not list.
require_reviewed() {
  local preview="$PREVIEW_DIR/$1.changes.json" waits_for
  if [[ ! -f "$preview" || "$(json_get "$(cat "$preview")" "o.unplanned === true")" != "true" ]]; then
    return 0
  fi
  waits_for="$(json_get "$(cat "$preview")" "o.waitsFor")"
  if [[ -n "$waits_for" ]]; then
    log "The preview could not plan $1 before $waits_for is applied: it is applied only if its plan destroys or replaces nothing"
    return 0
  fi
  if state_exists "$2"; then
    log "The preview did not plan $1, whose state exists now: run the preview again"
    exit 1
  fi
}

# $1: label, $2: values folder, then the deploy-aws.sh arguments. Plans the stack and applies its saved plan.
plan_and_apply() {
  require_reviewed "$1" "$2"
  shift 2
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
    aws elbv2 wait target-in-service --target-group-arn "$group" && continue
    # shellcheck disable=SC2016
    unhealthy="$(aws elbv2 describe-target-health --target-group-arn "$group" \
      --query 'length(TargetHealthDescriptions[?TargetHealth.State!=`healthy`])' --output text)"
    log "$service has $unhealthy targets that are not healthy in $group"
    exit 1
  done
}

# $1: file with the service-base outputs, $2: task JSON, $3: kind, $4: service.
run_task() {
  printf '%s' "$2" > "$work/$4.$3.json"
  "$SCRIPTS_DIR/run-one-off-task.sh" "$work/$4.$3.json" "$3" "$ECR_PREFIX-$4-$3" "${TF_VAR_image:?missing TF_VAR_image}"
}

# $1: file with the service-base outputs, $2: phase. Prints the names of the one_off_tasks of that phase, sorted.
phase_tasks() {
  json_get "$(cat "$1")" "Object.entries((o.one_off_tasks && o.one_off_tasks.value) || {}).filter(([, t]) => t.phase === '$2').map(([name]) => name).sort().join(' ')"
}

# $1: file with the service-base outputs, $2: task name. Prints the task of one_off_tasks as JSON.
named_task() {
  json_get "$(cat "$1")" "o.one_off_tasks.value['$2']"
}

# $1: file with the service-base outputs, $2: task name. Succeeds when the task fills no secret or one of the
# secrets it fills has no version yet.
task_unfilled() {
  local secrets secret versions
  secrets="$(json_get "$(cat "$1")" "Object.values(o.one_off_tasks.value['$2'].fills).join(' ')")"
  [[ -z "$secrets" ]] && return 0
  for secret in $secrets; do
    versions="$(aws secretsmanager list-secret-version-ids --secret-id "$secret" \
      --query 'length(Versions)' --output text)"
    [[ "$versions" == "0" ]] && return 0
  done
  return 1
}

# $1: service. Applies its service-base, runs its before_migrate tasks whose secrets have no version and its
# migrate task, applies its service stack and waits until it is stable.
deploy_service() {
  local service=$1 task
  load_artifacts "$service"
  plan_and_apply "services-$service-base" "services/$service/base" service-base "$service"
  stack_outputs service-base "services/$service/base" > "$work/$service.base.json"
  for task in $(phase_tasks "$work/$service.base.json" before_migrate); do
    require_identifier "task" "$task"
    if task_unfilled "$work/$service.base.json" "$task"; then
      run_task "$work/$service.base.json" "$(named_task "$work/$service.base.json" "$task")" "$task" "$service"
    fi
  done
  run_task "$work/$service.base.json" "$(output_value "$work/$service.base.json" migrate_task)" migrate "$service"
  plan_and_apply "services-$service" "services/$service" service "$service"
  wait_until_stable "$service" "$work/$service.base.json"
}

# $@: services. Deploys them at the same time, each with its own Terraform data folder because the service stacks
# share their code folder, and prints each one's output in order once all are done. The provider cache is filled
# first, one stack at a time, because concurrent inits cannot share it while they fill it. Fails when any fails,
# repeating the end of each failed one's output after all of them, where the reason is otherwise far above.
deploy_in_parallel() {
  local service stack failed=()
  local -A pids=()
  if [[ -n "${TF_PLUGIN_CACHE_DIR:-}" ]]; then
    for stack in service-base service; do
      TF_DATA_DIR="$work/terraform-data/cache-$stack" \
        terraform -chdir="$TF_ROOT/stacks/$stack" init -input=false -backend=false >/dev/null
    done
  fi
  for service in "$@"; do
    (
      export TF_DATA_DIR="$work/terraform-data/$service"
      deploy_service "$service"
    ) > "$work/$service.deploy.log" 2>&1 &
    pids[$service]=$!
  done
  for service in "$@"; do
    wait "${pids[$service]}" || failed+=("$service")
  done
  for service in "$@"; do
    log "== $service"
    cat "$work/$service.deploy.log"
  done
  if ((${#failed[@]} > 0)); then
    for service in "${failed[@]}"; do
      log "The deploy of $service failed; the end of its output:"
      tail -n 20 "$work/$service.deploy.log" >&2
    done
    exit 1
  fi
}

# Runs deploy-smoke with the test inbox of the platform stack as its mailbox; prod has no inbox and runs no suite.
run_smoke() {
  local base_url queue_url email_domain
  stack_outputs platform platform > "$work/platform.json"
  queue_url="$(output_value "$work/platform.json" smoke_inbox_queue_url)"
  email_domain="$(output_value "$work/platform.json" smoke_email_domain)"
  if [[ -z "$queue_url" || -z "$email_domain" ]]; then
    log "The platform stack of $ENVIRONMENT has no smoke inbox: the suite does not run"
    return 0
  fi
  stack_outputs edge edge > "$work/edge.json"
  base_url="$(output_value "$work/edge.json" api_base_url)"
  if [[ -z "$base_url" ]]; then
    log "The edge stack of $ENVIRONMENT has no api_base_url: the suite cannot run"
    exit 1
  fi
  if is_dry; then
    dry_text "pnpm nx run deploy-smoke:run with SMOKE_BASE_URL=$base_url SMOKE_INBOX_QUEUE_URL=$queue_url SMOKE_EMAIL_DOMAIN=$email_domain"
    return 0
  fi
  env SMOKE_BASE_URL="$base_url" SMOKE_INBOX_QUEUE_URL="$queue_url" SMOKE_EMAIL_DOMAIN="$email_domain" pnpm nx run deploy-smoke:run
}

ALLOW_MISSING="$PLAN_ONLY" "$SCRIPTS_DIR/verify-artifacts.sh" "$MANIFEST"

unplanned=()
shared_missing=0
shared_pending=""
if ((!SERVICES_ONLY)); then
  for stack in $("$deploy_aws" stacks); do
    if ((PLAN_ONLY)); then
      preview_plan "$shared_missing" "$shared_pending" "$stack" "$stack"
      state_exists "$stack" || shared_missing=1
      if [[ -z "$shared_pending" ]] && previewed_changes "$stack"; then
        shared_pending="$stack"
      fi
      continue
    fi
    require_reviewed "$stack" "$stack"
    "$deploy_aws" plan "$stack"
    if [[ "$stack" == global && "$(node "$SCRIPTS_DIR/plan-changes-cli.ts" count "$PLAN_DIR/global.changes.json")" == "0" ]]; then
      log "global has no changes: not applied"
      rm -f "$PLAN_DIR/global.tfplan"
      continue
    fi
    "$deploy_aws" apply "$stack"
  done
fi

after_services=()
deploying=()
for dir in "$TF_ROOT/environments/$ENVIRONMENT/services"/*/; do
  service="$(basename "$dir")"
  require_identifier "service" "$service"
  load_artifacts "$service"

  if ((PLAN_ONLY)); then
    base_pending="$shared_pending"
    if ((!SERVICES_ONLY)); then
      preview_plan "$shared_missing" "$shared_pending" "services-$service-base" service-base "$service"
      if [[ -z "$base_pending" ]] && previewed_changes "services-$service-base"; then
        base_pending="services-$service-base"
      fi
    fi
    base_missing="$shared_missing"
    state_exists "services/$service/base" || base_missing=1
    preview_plan "$base_missing" "$base_pending" "services-$service" service "$service"
    continue
  fi

  if ((SERVICES_ONLY)); then
    plan_and_apply "services-$service" "services/$service" service "$service"
    stack_outputs service-base "services/$service/base" > "$work/$service.base.json"
    wait_until_stable "$service" "$work/$service.base.json"
    continue
  fi

  deploying+=("$service")
done

if ((PARALLEL_SERVICES)); then
  deploy_in_parallel "${deploying[@]}"
else
  for service in "${deploying[@]}"; do
    deploy_service "$service"
  done
fi
for service in "${deploying[@]}"; do
  for task in $(phase_tasks "$work/$service.base.json" after_services); do
    require_identifier "task" "$task"
    after_services+=("$service:$task")
  done
done

if ((PLAN_ONLY)); then
  summarize_unplanned
  rm -f "$PLAN_DIR"/*.tfplan
  log "$ENVIRONMENT: $MODE written to $PLAN_DIR"
  exit 0
fi

if [[ "$MODE" == deploy ]]; then
  for entry in "${after_services[@]}"; do
    service="${entry%%:*}"
    task="${entry#*:}"
    load_artifacts "$service"
    run_task "$work/$service.base.json" "$(named_task "$work/$service.base.json" "$task")" "$task" "$service"
  done
fi

if [[ "${SMOKE:-1}" == "1" ]]; then
  run_smoke
fi
log "$ENVIRONMENT: $MODE done"
