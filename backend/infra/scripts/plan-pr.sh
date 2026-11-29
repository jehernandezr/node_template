#!/usr/bin/env bash
# Plans against dev the stacks a pull request changes (pr-plan-scope-cli.mjs), read-only and without the state lock,
# and writes their changes as Markdown for the pull request comment (ADR 0043). edge is never planned. A plan that
# fails, for example because the pull request plan role may not read the state of a service with real time, is
# listed as not planned; the preview after the merge plans every stack.
# The comment starts with the <!-- terraform-plan --> marker, by which plan-pr.yml finds and updates its own comment.
# Usage: plan-pr.sh <base commit> <head commit> <comment file>
# Variables: PLAN_DIR (the runner's temporary folder by default), TF_ROOT.
set -euo pipefail

# shellcheck source=pipeline-common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/pipeline-common.sh"

BASE="${1:?usage: plan-pr.sh <base> <head> <comment file>}"
HEAD="${2:?usage: plan-pr.sh <base> <head> <comment file>}"
COMMENT="${3:?usage: plan-pr.sh <base> <head> <comment file>}"
export ENV=dev READ_ONLY=1
export PLAN_DIR="${PLAN_DIR:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}/terraform-plans/pr}"

targets="$(git -C "$REPO_ROOT" diff --name-only "$BASE...$HEAD" | node "$SCRIPTS_DIR/pr-plan-scope-cli.mjs")"
{
  echo "<!-- terraform-plan -->"
  echo "## Terraform plan against dev"
  echo
  if [[ -z "$targets" ]]; then
    echo "No stack this pull request can plan changes. The preview after the merge plans every stack."
  fi
} > "$COMMENT"

while IFS= read -r target; do
  [[ -z "$target" ]] && continue
  read -r -a args <<< "$target"
  if ! GITHUB_STEP_SUMMARY="$COMMENT" "$SCRIPTS_DIR/deploy-aws.sh" plan "${args[@]}"; then
    printf '### dev %s\n\nNot planned: the plan failed or this role may not read its state. See the job log.\n' "$target" >> "$COMMENT"
  fi
done <<< "$targets"
rm -rf "$PLAN_DIR"
