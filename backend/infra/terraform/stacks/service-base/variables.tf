variable "service_name" {
  description = "Service name, the same as its app in backend/apps and its key in db_services and valkey_services of the data stack."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9_]{1,20}$", var.service_name))
    error_message = "service_name uses lowercase letters, digits and underscores, starts with a letter and is 2 to 21 characters long."
  }
}

# --- Components ---------------------------------------------------------------
# Which components the service runs and what each one may use. This stack owns their roles, log groups and
# security groups; the service stack runs them with the routes and sizes of its own tfvars, under the same keys.

variable "api" {
  description = "HTTP API of the service. runtime \"lambda\" gets a function role, \"fargate\" an execution and a task role. Changing the runtime means changing this field, the artifact and the service stack."
  type = object({
    runtime      = string
    files_access = optional(bool, false)
    ses_send     = optional(bool, false)
    sms_send     = optional(bool, false)
  })
  default = null

  validation {
    condition     = var.api == null || contains(["lambda", "fargate"], try(var.api.runtime, ""))
    error_message = "api.runtime must be lambda or fargate."
  }
}

variable "realtime" {
  description = "Realtime gateway (Socket.IO and SSE), always on Fargate. publish grants it the producer topics and queues from the topology."
  type = object({
    publish      = optional(bool, false)
    files_access = optional(bool, false)
    ses_send     = optional(bool, false)
    sms_send     = optional(bool, false)
  })
  default = null
}

variable "workers" {
  description = "Fargate workers (worker.ts). Each runs the outbox relay, the jobs and saga recovery. With queue it consumes only that queue and receives its QUEUE_URL; without queue it consumes nothing, for a service whose contract has no queues."
  type = map(object({
    queue        = optional(string)
    files_access = optional(bool, false)
    ses_send     = optional(bool, false)
    sms_send     = optional(bool, false)
  }))
  default = {}
}

variable "consumers" {
  description = "Lambda consumers of a queue (lambda.consumer), one queue each, which no worker polls. Each receives the QUEUE_URL of its queue; the service stack attaches the queue to the function role with its event source mapping."
  type = map(object({
    queue        = string
    files_access = optional(bool, false)
    ses_send     = optional(bool, false)
    sms_send     = optional(bool, false)
  }))
  default = {}
}

variable "one_off_task" {
  description = "Size of the one-off Fargate tasks the pipeline registers with the new image: migrate from migrate_task and each task of one_off_tasks."
  type = object({
    cpu    = optional(number, 512)
    memory = optional(number, 1024)
  })
  default = {}
}

variable "long_jobs" {
  description = "Own ECS task for the long jobs started with placement task: its size and whether it reaches the files bucket. Null runs every long job in the process that claims it."
  type = object({
    cpu          = optional(number, 1024)
    memory       = optional(number, 4096)
    files_access = optional(bool, false)
  })
  default = null
}

variable "one_off_tasks" {
  description = "One-off tasks of the service besides migrate, by the name of the bundle each one starts (<name>.mjs). before_migrate runs before migrate while a secret of task_secrets it fills has no version yet, and gets only AWS_REGION and <SECRET>_SECRET_ARN of each secret it fills, because the service configuration is not valid before; after_services runs once every service is deployed, with the one-off environment and secrets."
  type = map(object({
    phase = string
    fills = optional(list(string), [])
  }))
  default = {}

  validation {
    condition     = alltrue([for name, t in var.one_off_tasks : can(regex("^[a-z][a-z0-9-]*$", name)) && name != "migrate" && contains(["before_migrate", "after_services"], t.phase)])
    error_message = "one_off_tasks are bundle names in kebab case other than migrate, each with phase before_migrate or after_services."
  }

  validation {
    condition     = alltrue([for t in values(var.one_off_tasks) : alltrue([for s in t.fills : contains(keys(var.task_secrets), s)]) && (length(t.fills) == 0 || t.phase == "before_migrate")])
    error_message = "A one-off task fills only secrets of task_secrets, and only a before_migrate task fills one."
  }
}

variable "task_secrets" {
  description = "Secrets this stack creates empty for a before_migrate task of one_off_tasks to fill, because a value generated here would reach the state: variable name to description. The service gets them like the other secrets."
  type        = map(string)
  default     = {}

  validation {
    condition     = alltrue([for name in keys(var.task_secrets) : can(regex("^[A-Z][A-Z0-9_]*$", name))])
    error_message = "task_secrets are environment variable names in uppercase, such as IDENTITY_SIGNING_KEYS."
  }

  validation {
    condition     = length(setintersection(keys(var.task_secrets), var.generated_secrets)) == 0
    error_message = "A secret is either generated by this stack or filled by a task, not both."
  }
}

# --- Access to shared resources ------------------------------------------------------

variable "database_access" {
  description = "Uses its roles and its databases (shards and catalog) from the data stack: the DB_* variables with DB_AUTH=iam and rds-db:connect for the app and reader roles (only the owner role in the migrate task)."
  type        = bool
  default     = true
}

variable "saga_log_access" {
  description = "Runs sagas, so it writes the saga log of the sagas service directly: the SAGA_LOG_DB_* variables name the sagas app and reader roles and catalog, and the components get rds-db:connect for those roles (not the migrate task)."
  type        = bool
  default     = false
}

variable "database_pool_max" {
  description = "Connections of each pool (DB_POOL_MAX). Transactions pin their RDS Proxy connection, so size it for pinned connections."
  type        = number
  default     = 10
}

variable "database_statement_timeout_ms" {
  description = "Statement timeout of each connection in milliseconds (DB_STATEMENT_TIMEOUT_MS)."
  type        = number
  default     = 30000
}

variable "database_connect_timeout_ms" {
  description = "Time a new connection has to reach the proxy or a replica in milliseconds (DB_CONNECT_TIMEOUT_MS), so a shard that does not answer fails within the deadline of a cross-shard walk."
  type        = number
  default     = 5000

  validation {
    condition     = var.database_connect_timeout_ms >= 1 && floor(var.database_connect_timeout_ms) == var.database_connect_timeout_ms
    error_message = "database_connect_timeout_ms must be a whole number of milliseconds of at least 1."
  }
}

variable "environment_variables" {
  description = "The service's own environment variables. They do not replace the platform ones (SERVICE_NAME, AWS_*, DB_*, VALKEY_*, REGIONS, SERVICE_REGION...)."
  type        = map(string)
  default     = {}

  validation {
    condition     = !contains(keys(var.environment_variables), "TENANT_MOVE_TARGETS")
    error_message = "TENANT_MOVE_TARGETS stays unset in a deployed environment: each shard's group follows the naming convention."
  }

  validation {
    condition     = !contains(keys(var.environment_variables), "AUTH_JWKS_URL")
    error_message = "AUTH_JWKS_URL comes from the issuer of common.tfvars; do not set it here."
  }

  validation {
    condition     = !contains(keys(var.environment_variables), "TRUST_PROXY_HOPS")
    error_message = "TRUST_PROXY_HOPS is gone: the services take the client IP from CloudFront-Viewer-Address and never trust X-Forwarded-For."
  }
}

variable "generated_secrets" {
  description = "Variables whose value this stack generates: a random 64-character value in a Secrets Manager secret of the service, written once through a write-only attribute so it never reaches the state. Every component receives them, Fargate through valueFrom and Lambda through SECRETS_MAP."
  type        = set(string)
  default     = []

  validation {
    condition     = alltrue([for name in var.generated_secrets : can(regex("^[A-Z][A-Z0-9_]*$", name))])
    error_message = "generated_secrets are environment variable names in uppercase, such as IDENTITY_DATA_KEY."
  }
}

variable "secret_recovery_window_days" {
  description = "Recovery window in days for a deleted secret of the service. 0 deletes it immediately (disposable environments only)."
  type        = number
  default     = 30
}

variable "secrets" {
  description = "Secrets created outside this stack: variable name to valueFrom (Secrets Manager ARN, with an optional JSON key). The secrets of generated_secrets and task_secrets are not listed here."
  type        = map(string)
  default     = {}
}

variable "secrets_kms_key_arns" {
  description = "CMK of the own secrets."
  type        = list(string)
  default     = []
}

variable "task_policies" {
  description = "Own inline IAM policies (name to JSON) for all roles of the service. What only one component uses fits better in an option of that component."
  type        = map(string)
  default     = {}
}

variable "enable_execute_command" {
  description = "ECS Exec on the Fargate tasks of the service: grants the task roles its channels, and the service stack enables it on the ECS services. It is audited with the cluster CMK."
  type        = bool
  default     = false
}

variable "log_retention_days" {
  description = "Retention in days of the service logs."
  type        = number
  default     = 30
}

variable "topology_file" {
  description = "Exported topology (backend/infra/terraform/topology.json), absolute path or relative to this stack: its callees give INTERNAL_API_BASE_URLS and INTERNAL_API_CALLERS."
  type        = string
  default     = "../../topology.json"
}

variable "keys" {
  description = "KMS keys of the service for @platform/keys: data issues the data keys of FieldCipher (KEYS_DATA_KEY_ARN), signing signs the tokens of TokenSigner (KEYS_SIGNING_KEY_ARN). Every component but migrate uses them."
  type = object({
    data    = optional(bool, false)
    signing = optional(bool, false)
  })
  default = {}
}
