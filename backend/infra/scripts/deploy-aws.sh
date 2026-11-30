#!/usr/bin/env bash
# Terraform per stack against AWS. The pipeline and people use it, with the same rules (ADR 0043).
#   ENV=dev deploy-aws.sh stacks                          # the shared stacks of the environment, in order
#   ENV=dev deploy-aws.sh plan    <stack>                 # global, network, platform, data, messaging or edge
#   ENV=dev deploy-aws.sh apply   <stack>                 # applies the saved plan of that stack and nothing else
#   ENV=dev deploy-aws.sh destroy <stack>
#   ENV=dev deploy-aws.sh plan    service-base <service>  # roles, log groups, security groups and one-off tasks
#   ENV=dev deploy-aws.sh plan    service <service>       # runtime of one service, which reads its service-base
# plan saves <label>.tfplan and <label>.changes.json (the changed addresses and actions) in PLAN_DIR, and adds the
# changes to the job summary. With READ_ONLY=1 (the preview) only <label>.changes.json reaches PLAN_DIR: the plan file
# and the terraform show output, which print sensitive values in clear, stay in a private folder removed on exit, and a
# failed step removes the plan file. apply applies that saved plan and deletes it; with PREVIEW_DIR it first stops when the
# plan destroys or replaces an address that $PREVIEW_DIR/<label>.changes.json, the preview of the same stack, did not
# list. A stack that reads outputs of another one is planned after that other one is applied, so no plan goes stale.
# Each stack gets environments/<env>/common.tfvars before its own terraform.tfvars, which never repeats those keys.
# Variables: ENV (dev), PLAN_DIR (the runner's temporary folder by default), PREVIEW_DIR, READ_ONLY=1 plans without
# the state lock (the read-only plan roles cannot write it), LOCK_TIMEOUT (5m), AUTO_APPROVE=1 skips the destroy
# confirmation, DRY_RUN=1 prints apply and destroy instead of running them. The artifacts of a service arrive as
# TF_VAR_image and TF_VAR_lambda_package. Credentials: OIDC in CI, a profile locally.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

ENV="${ENV:-dev}"
ORDER=(global network platform data messaging edge)
PLAN_DIR="${PLAN_DIR:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}/terraform-plans/$ENV}"
LOCK_TIMEOUT="${LOCK_TIMEOUT:-5m}"
PRIVATE_DIR="$(mktemp -d)"
trap 'rm -rf "$PRIVATE_DIR"' EXIT

if [[ "$ENV" == "local" ]]; then
  log "There is no Terraform locally: use backend/infra/scripts/local.sh"
  exit 1
fi
require_identifier "environment" "$ENV"

usage() {
  log "Usage: ENV=<dev|staging|prod> $0 stacks | <plan|apply|destroy> <stack> | <plan|apply|destroy> <service-base|service> <service>"
  exit 2
}

shared_stacks() {
  local stack
  for stack in "${ORDER[@]}"; do
    if [[ -d "$TF_ROOT/environments/$ENV/$stack" ]]; then
      echo "$stack"
    fi
  done
}

write_summary() {
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    cat >> "$GITHUB_STEP_SUMMARY"
  else
    cat >&2
  fi
}

# $1: stack folder (stacks/<x>), $2: values folder (environments/<env>/<y>), $3: action.
tf_run() {
  local code="$TF_ROOT/stacks/$1" values="$TF_ROOT/environments/$ENV/$2" action=$3
  local common="$TF_ROOT/environments/$ENV/common.tfvars"
  local label="${2//\//-}"
  local plan_file="$PLAN_DIR/$label.tfplan" changes="$PLAN_DIR/$label.changes.json"
  local file
  for file in "$common" "$values/terraform.tfvars" "$values/backend.tfvars"; do
    if [[ ! -f "$file" ]]; then
      log "$file does not exist"
      exit 1
    fi
  done
  terraform -chdir="$code" init -input=false -reconfigure -backend-config="$values/backend.tfvars" >/dev/null
  case "$action" in
    plan)
      local lock=(-lock-timeout="$LOCK_TIMEOUT") show="$PRIVATE_DIR/$label.show.json"
      if [[ "${READ_ONLY:-0}" == "1" ]]; then
        lock=(-lock=false)
        plan_file="$PRIVATE_DIR/$label.tfplan"
      fi
      mkdir -p "$PLAN_DIR"
      terraform -chdir="$code" plan -input=false "${lock[@]}" \
        -var-file="$common" -var-file="$values/terraform.tfvars" -out="$plan_file" >&2 || {
        rm -f "$plan_file"
        exit 1
      }
      terraform -chdir="$code" show -json "$plan_file" > "$show" || {
        rm -f "$plan_file"
        exit 1
      }
      node "$SCRIPTS_DIR/plan-changes-cli.mjs" summary "$show" "$changes" "$ENV $2" | write_summary || {
        rm -f "$plan_file" "$changes"
        exit 1
      }
      ;;
    apply)
      if [[ ! -f "$plan_file" ]]; then
        log "No saved plan in $plan_file. Run first: ENV=$ENV $0 plan"
        exit 1
      fi
      if [[ -n "${PREVIEW_DIR:-}" ]]; then
        if [[ ! -f "$PREVIEW_DIR/$label.changes.json" ]]; then
          log "The preview has no plan of $2: run the preview again"
          exit 1
        fi
        node "$SCRIPTS_DIR/plan-changes-cli.mjs" check "$PREVIEW_DIR/$label.changes.json" "$changes"
      fi
      run terraform -chdir="$code" apply -input=false -lock-timeout="$LOCK_TIMEOUT" "$plan_file"
      rm -f "$plan_file"
      ;;
    destroy)
      run terraform -chdir="$code" destroy -input=false -lock-timeout="$LOCK_TIMEOUT" \
        -var-file="$common" -var-file="$values/terraform.tfvars" ${AUTO_APPROVE:+-auto-approve}
      ;;
  esac
}

action="${1:-}"
case "$action" in
  stacks)
    shared_stacks
    exit 0
    ;;
  plan | apply | destroy) ;;
  *) usage ;;
esac

case "${2:-}" in
  service-base)
    require_identifier "service" "${3:-}"
    echo "==> terraform $action service-base ${3} ($ENV)" >&2
    tf_run service-base "services/$3/base" "$action"
    ;;
  service)
    require_identifier "service" "${3:-}"
    echo "==> terraform $action service ${3} ($ENV)" >&2
    tf_run service "services/$3" "$action"
    ;;
  global | network | platform | data | messaging | edge)
    echo "==> terraform $action $2 ($ENV)" >&2
    tf_run "$2" "$2" "$action"
    ;;
  *) usage ;;
esac
