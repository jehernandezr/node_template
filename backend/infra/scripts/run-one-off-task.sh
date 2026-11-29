#!/usr/bin/env bash
# Runs one one-off task of a service with the new image (ADR 0043): registers its task definition from a
# service-base task output (migrate_task, one_off_task or signing_keys_task), runs it on Fargate in the private
# subnets, waits until it stops and requires exit code 0. The migrate task runs with its own task role, as
# <service>_owner; the deploy role never connects to the database.
# Usage: run-one-off-task.sh <task.json> <migrate|signing-keys|seed> <family> <image>
# Variables: AWS_REGION (required), ONE_OFF_WAITS (6 rounds of the ten-minute ECS waiter), DRY_RUN=1 prints the registration and the run instead of making them.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

TASK="${1:?usage: run-one-off-task.sh <task.json> <kind> <family> <image>}"
KIND="${2:?usage: run-one-off-task.sh <task.json> <kind> <family> <image>}"
FAMILY="${3:?usage: run-one-off-task.sh <task.json> <kind> <family> <image>}"
IMAGE="${4:?usage: run-one-off-task.sh <task.json> <kind> <family> <image>}"
: "${AWS_REGION:?missing AWS_REGION}"
CLI="$SCRIPTS_DIR/one-off-task-cli.mjs"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
node "$CLI" definition "$TASK" "$KIND" "$FAMILY" "$IMAGE" "$AWS_REGION" > "$work/definition.json"
cluster="$(node "$CLI" cluster "$TASK" "$KIND")"
network="$(node "$CLI" network "$TASK" "$KIND")"

log "==> one-off task $KIND ($FAMILY)"
if is_dry; then
  dry_print aws ecs register-task-definition --cli-input-json "file://$FAMILY.json"
  dry_print aws ecs run-task --cluster "$cluster" --task-definition "$FAMILY" --launch-type FARGATE \
    --network-configuration "$network"
  exit 0
fi

definition_arn="$(aws ecs register-task-definition --cli-input-json "file://$work/definition.json" \
  --query 'taskDefinition.taskDefinitionArn' --output text)"
task_arn="$(aws ecs run-task --cluster "$cluster" --task-definition "$definition_arn" --launch-type FARGATE \
  --network-configuration "$network" --started-by "deploy-$KIND" --query 'tasks[0].taskArn' --output text)"
if [[ -z "$task_arn" || "$task_arn" == "None" ]]; then
  log "ECS did not start the $KIND task"
  exit 1
fi
waits=0
until aws ecs wait tasks-stopped --cluster "$cluster" --tasks "$task_arn"; do
  waits=$((waits + 1))
  if ((waits >= ${ONE_OFF_WAITS:-6})); then
    log "The $KIND task $task_arn has not stopped"
    exit 1
  fi
done
aws ecs describe-tasks --cluster "$cluster" --tasks "$task_arn" > "$work/described.json"
node "$CLI" outcome "$work/described.json"
