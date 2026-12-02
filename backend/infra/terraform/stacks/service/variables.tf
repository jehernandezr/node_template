variable "service_name" {
  description = "Service name, the same as its app in backend/apps and its key in db_services and valkey_services of the data stack."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9_]{1,20}$", var.service_name))
    error_message = "service_name uses lowercase letters, digits and underscores, starts with a letter and is 2 to 21 characters long."
  }
}

# --- Artifacts (the pipeline passes them with TF_VAR_image and TF_VAR_lambda_package) ---

variable "image" {
  description = "Service image for everything that runs on Fargate (API, realtime and workers). Pin it by digest or immutable tag."
  type        = string
  default     = null
}

variable "lambda_package" {
  description = "esbuild bundle of the service for everything that runs on Lambda (API and consumers): s3_bucket and s3_key, or a local filename."
  type = object({
    s3_bucket         = optional(string)
    s3_key            = optional(string)
    s3_object_version = optional(string)
    filename          = optional(string)
    source_code_hash  = optional(string)
  })
  default = null
}

# --- Entry points ---------------------------------------------------------------

variable "api" {
  description = <<-EOT
    HTTP API of the service in the shared API, behind CloudFront and its WAF. Its runtime comes from
    service-base: on "lambda" a function with the lambda.ts adapter uses the Lambda fields; on "fargate" a
    container with main.ts behind the internal ALB and the VPC link, with the listener priority of the
    service in listener-priorities.json, uses the Fargate fields.
    route_prefixes never reach /internal, which only the internal routing serves (ADR 0040): no /, no prefix under
    /internal and no wildcard before the prefix is fixed.
  EOT
  type = object({
    route_prefixes = list(string)

    # Lambda
    handler                        = optional(string, "lambda.handler")
    memory_size                    = optional(number, 1024)
    timeout                        = optional(number, 29)
    reserved_concurrent_executions = optional(number)

    # Fargate
    command            = optional(list(string))
    container_port     = optional(number, 3000)
    lattice_port       = optional(number, 3001)
    cpu                = optional(number, 512)
    memory             = optional(number, 1024)
    desired_count      = optional(number, 1)
    min_capacity       = optional(number, 1)
    max_capacity       = optional(number, 4)
    cpu_target_percent = optional(number, 60)
    health_check_path  = optional(string, "/health")
    spot               = optional(bool, false)
  })
  default = null

  validation {
    condition     = var.api == null || try(var.api.lattice_port != var.api.container_port, true)
    error_message = "api.lattice_port must differ from api.container_port: only the Lattice target port trusts the caller identity header (ADR 0040)."
  }

  validation {
    condition     = var.api == null || alltrue([for path in try(var.api.route_prefixes, []) : !(path == "/" || startswith(lower(regex("^[^*?]*", path)), "/internal") || (length(regex("^[^*?]*", path)) < length(path) && startswith("/internal", lower(regex("^[^*?]*", path)))))])
    error_message = "api.route_prefixes cannot be /, start with /internal or hold a wildcard that reaches it: the internal API is never public (ADR 0040)."
  }
}

variable "realtime" {
  description = "Realtime gateway (Socket.IO and SSE). Always on Fargate behind the platform public ALB, with the listener priority of the service in listener-priorities.json. path_patterns are required and never reach /internal (ADR 0040); host_headers only narrow them. What it may use is set in service-base."
  type = object({
    path_patterns      = optional(list(string), [])
    host_headers       = optional(list(string), [])
    command            = optional(list(string))
    container_port     = optional(number, 3000)
    cpu                = optional(number, 512)
    memory             = optional(number, 1024)
    desired_count      = optional(number, 1)
    min_capacity       = optional(number, 1)
    max_capacity       = optional(number, 4)
    cpu_target_percent = optional(number, 60)
    health_check_path  = optional(string, "/health")
  })
  default = null

  validation {
    condition     = var.realtime == null || length(try(var.realtime.path_patterns, [])) > 0
    error_message = "realtime needs path_patterns: a rule with only host_headers routes every path of the host, /internal included."
  }

  validation {
    condition     = var.realtime == null || alltrue([for path in try(var.realtime.path_patterns, []) : !(path == "/" || startswith(lower(regex("^[^*?]*", path)), "/internal") || (length(regex("^[^*?]*", path)) < length(path) && startswith("/internal", lower(regex("^[^*?]*", path)))))])
    error_message = "realtime.path_patterns cannot be /, start with /internal or hold a wildcard that reaches it (/*, *, /in*): the internal API is never public (ADR 0040)."
  }
}

variable "workers" {
  description = "Fargate workers (worker.ts), with the same keys as in service-base. Each runs the outbox relay, the jobs and saga recovery with at least one task (ADR 0039). A worker with a queue in service-base scales on its depth; without queue it runs exactly one task."
  type = map(object({
    command             = optional(list(string))
    cpu                 = optional(number, 512)
    memory              = optional(number, 1024)
    min_capacity        = optional(number, 1)
    max_capacity        = optional(number, 4)
    spot                = optional(bool, true)
    scale_out_threshold = optional(number, 1)
    messages_per_task   = optional(number, 100)
    steps               = optional(number, 5)
    scale_in_periods    = optional(number, 10)
  }))
  default = {}

  validation {
    condition     = alltrue([for worker in values(var.workers) : worker.min_capacity >= 1])
    error_message = "workers keep min_capacity >= 1: the worker owns the outbox relay, the jobs and saga recovery."
  }
}

variable "consumers" {
  description = "Lambda consumers of a queue (SQS adapter with partial failures), with the same keys as in service-base, which sets their queue. A consumer of a FIFO queue sets batch_size = 1."
  type = map(object({
    handler                         = optional(string, "lambda.consumer")
    memory_size                     = optional(number, 512)
    timeout                         = optional(number, 30)
    batch_size                      = optional(number, 10)
    maximum_batching_window_seconds = optional(number, 0)
    maximum_concurrency             = optional(number, 5)
    filter_patterns                 = optional(list(string), [])
  }))
  default = {}
}

variable "lambda_runtime" {
  description = "Runtime of the service functions. It must be the major version in .nvmrc; service-lambda rejects any other."
  type        = string
  default     = "nodejs24.x"
}

variable "topology_file" {
  description = "Exported topology (backend/infra/terraform/topology.json), absolute path or relative to this stack: the services whose callees name this one may call its internal API."
  type        = string
  default     = "../../topology.json"
}

variable "alarms" {
  description = "Thresholds of the alarm catalog of the service (ADR 0046): the share of API requests answered 5xx, in percent, the p99 latency of the API, in milliseconds, and how many five-minute periods in a row each must exceed before it alarms; and the alarm counters only this service writes (UnexpectedPayments for billing), each alarming on any count."
  type = object({
    error_rate_percent = optional(number, 5)
    p99_latency_ms     = optional(number, 2000)
    evaluation_periods = optional(number, 3)
    counters           = optional(list(string), [])
  })
  default = {}

  validation {
    condition     = var.alarms.error_rate_percent > 0 && var.alarms.error_rate_percent <= 100 && var.alarms.p99_latency_ms > 0 && var.alarms.evaluation_periods >= 1
    error_message = "alarms needs an error rate above 0 and up to 100, a positive p99 latency and at least one evaluation period."
  }

  validation {
    condition     = alltrue([for counter in var.alarms.counters : contains(["UnexpectedPayments"], counter)])
    error_message = "alarms.counters names only the service alarm counters of AlarmMetric: UnexpectedPayments."
  }
}
