# shellcheck shell=bash
# Shared functions of the pipeline scripts. They are loaded with source from scripts
# that already enable set -euo pipefail. With DRY_RUN=1 each command passed to run is printed with the "+ " prefix
# on stdout instead of running; capture returns "<dry-run>" and shows the command on stderr. The deploy scripts call
# their reads directly, so a dry run reads the real state and only skips the writes.

REPO_ROOT="${REPO_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)}"
SCRIPTS_DIR="$REPO_ROOT/backend/infra/scripts"
TF_ROOT="${TF_ROOT:-$REPO_ROOT/backend/infra/terraform}"
export REPO_ROOT SCRIPTS_DIR TF_ROOT

log() {
  printf '%s\n' "$*" >&2
}

# Stops with exit 2 when one of the named variables is set outside the emulator: each replaces a step of the real
# path (backend/infra/emulator/runtime.json), so only a run outside GitHub Actions, with EMULATOR_STATE_DIR
# and with AWS_ENDPOINT_URL on the emulator host may set it. A shell that holds a real session never takes a stand-in.
require_real_path() {
  local name
  for name in "$@"; do
    if [[ -n "${!name:-}" ]] && ! on_emulator; then
      log "$name replaces a step of the real path: only the emulator sets it"
      exit 2
    fi
  done
}

# Whether this run targets the emulator: outside GitHub Actions, with its state folder and its local endpoint.
on_emulator() {
  [[ -n "${EMULATOR_STATE_DIR:-}" && "${GITHUB_ACTIONS:-}" != "true" ]] &&
    [[ "${AWS_ENDPOINT_URL:-}" =~ ^http://(127\.0\.0\.1|localhost):[0-9]+/?$ ]]
}

# The registry of the ECR of the account, as ECR answers it: the host of the proxy endpoint of its authorization
# token, <account>.dkr.ecr.<region>.amazonaws.com in AWS.
ecr_registry() {
  aws ecr get-authorization-token --region "$AWS_REGION" --query 'authorizationData[0].proxyEndpoint' --output text |
    sed -E 's#^https?://##'
}

is_dry() {
  [[ "${DRY_RUN:-0}" == "1" ]]
}

# Writes a word in single quotes only if it has characters the shell would interpret.
quote_word() {
  if [[ "$1" =~ ^[A-Za-z0-9_@%+=:,./-]+$ ]]; then
    printf '%s' "$1"
  else
    printf "'%s'" "${1//\'/\'\\\'\'}"
  fi
}

# Prints a "+ command ..." line on stdout without running it, and appends it to PIPELINE_LOG when that is set.
dry_print() {
  local line="+" word
  for word in "$@"; do
    line+=" $(quote_word "$word")"
  done
  printf '%s\n' "$line"
  if [[ -n "${PIPELINE_LOG:-}" ]]; then
    printf '%s\n' "$line" >> "$PIPELINE_LOG"
  fi
}

# Prints free text (pipelines, subshells) with the "+ " prefix, also to PIPELINE_LOG when that is set.
dry_text() {
  printf '+ %s\n' "$1"
  if [[ -n "${PIPELINE_LOG:-}" ]]; then
    printf '+ %s\n' "$1" >> "$PIPELINE_LOG"
  fi
}

# Runs the command or, in DRY_RUN, prints it.
run() {
  if is_dry; then
    dry_print "$@"
    return 0
  fi
  "$@"
}

# Returns the output of the command. In DRY_RUN it shows it on stderr and returns "<dry-run>".
capture() {
  if is_dry; then
    dry_print "$@" >&2
    printf '%s\n' '<dry-run>'
    return 0
  fi
  "$@"
}

# Checks an existence condition. In DRY_RUN it prints the command and answers that it does not exist,
# so the flow continues to the creation or the upload.
probe() {
  if is_dry; then
    dry_print "$@"
    return 1
  fi
  "$@" >/dev/null 2>&1
}

# Reads a field of a JSON: json_get <json> <expression over o>. Prints the value, or nothing if it is
# null or undefined. Strings come out without quotes and the rest as JSON.
json_get() {
  printf '%s' "$1" | node -e "
    const o = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
    const v = ($2);
    if (v === undefined || v === null) process.exit(0);
    process.stdout.write(typeof v === 'string' ? v : JSON.stringify(v));
  "
}

# Reads key = "value" from a backend.tfvars: backend_value <file> <key>. Prints nothing when the key is missing.
backend_value() {
  sed -n "s/^$2[[:space:]]*=[[:space:]]*\"\\([^\"]*\\)\".*/\\1/p" "$1" | head -n 1
}

# Validates a service or environment name before using it in paths and expressions.
require_identifier() {
  local label=$1 value=$2
  if [[ ! "$value" =~ ^[a-z0-9][a-z0-9-]*$ ]]; then
    log "invalid $label: $value"
    exit 1
  fi
}

# Writes KEY=value to GITHUB_ENV or, outside Actions, to stdout.
export_value() {
  local key=$1 value=$2
  if [[ -n "${GITHUB_ENV:-}" ]]; then
    printf '%s=%s\n' "$key" "$value" >> "$GITHUB_ENV"
  else
    printf '%s=%s\n' "$key" "$value"
  fi
}
