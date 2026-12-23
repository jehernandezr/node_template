# --- Alarms and costs ------------------------------------------------------------

variable "alarm_email" {
  description = "Email that receives alarms and cost notices. Creates an encrypted SNS topic and the subscription (the recipient must confirm it). In staging and prod this value or alarm_topic_arn is required."
  type        = string
  default     = null

  validation {
    condition = var.alarm_email == null || !contains(["staging", "prod"], var.environment) || (
      !strcontains(upper(var.alarm_email), "REEMPLAZAR") && !endswith(lower(var.alarm_email), "example.com")
    )
    error_message = "In staging and prod alarm_email must be a real mailbox, not an example value (REEMPLAZAR or example.com)."
  }
}

variable "alarm_topic_arn" {
  description = "ARN of an existing SNS topic for alarms and cost notices. Ignored if you set alarm_email."
  type        = string
  default     = null
}

variable "monthly_budget" {
  description = "Monthly budget of the environment in budget_currency. Notifies the alarm topic at 80 % and 100 % actual and at 100 % forecasted. Null creates no budget."
  type        = number
  default     = null
}

variable "budget_currency" {
  description = "Budget currency."
  type        = string
  default     = "USD"
}

variable "budget_cost_filter_tags" {
  description = "Cost allocation tags (activated in Billing) that filter the budget, for example { Environment = \"prod\" }. Empty counts the whole account."
  type        = map(string)
  default     = {}
}

# --- HTTP API and load balancers ------------------------------------------------

variable "api_throttling_burst_limit" {
  description = "Maximum request burst of the HTTP API."
  type        = number
  default     = 500
}

variable "api_throttling_rate_limit" {
  description = "Sustained requests per second of the HTTP API."
  type        = number
  default     = 1000
}

variable "alb_idle_timeout_seconds" {
  description = "Idle timeout of the real-time ALB. Greater than the Socket.IO and SSE ping interval."
  type        = number
  default     = 3600
}

variable "alb_deletion_protection" {
  description = "Deletion protection for the ALBs (realtime, internal API and OpenObserve)."
  type        = bool
  default     = true
}

# --- Observability --------------------------------------------------------------

variable "internal_alb_tls" {
  description = "Whether the internal API ALB and the OpenObserve ALB listen on HTTPS, with regional certificates this stack issues and validates by DNS. Required in staging and prod; dev keeps plain HTTP inside the VPC. Null follows the environment."
  type        = bool
  default     = null

  validation {
    condition     = var.internal_alb_tls != false || !contains(["staging", "prod"], var.environment)
    error_message = "Staging and prod carry passwords, tokens and the OpenObserve credentials over the internal ALBs: set internal_alb_tls = true."
  }
}

variable "observability_enabled" {
  description = "Deploys OpenObserve. false leaves it out, and the services start with OTEL_SDK_DISABLED."
  type        = bool
  default     = true
}

variable "observability_root_user_email" {
  description = "Login of the OpenObserve root user. Null uses observability@<domain>; it receives no mail."
  type        = string
  default     = null
}

variable "observability_data_retention_days" {
  description = "Telemetry retention in OpenObserve."
  type        = number
  default     = 30
}

# --- Files and email ---------------------------------------------------------------

variable "files_cors_allowed_origins" {
  description = "CORS origins of the user files bucket, for example https://app.example.com. Without origins the bucket is not created."
  type        = list(string)
  default     = []
}

variable "files_malware_protection" {
  description = "Turns on GuardDuty Malware Protection for the files bucket; the services with files_access then read its verdicts (FILES_MALWARE_SCAN=guardduty)."
  type        = bool
  default     = false
}

variable "ses_domain" {
  description = "SES sender domain. Null creates neither SES nor the email events queue (messaging stack)."
  type        = string
  default     = null
}

variable "ses_dmarc_policy" {
  description = "DMARC policy: none, quarantine or reject. Start with none."
  type        = string
  default     = "none"
}

variable "ses_dmarc_report_email" {
  description = "Destination of the DMARC reports (rua)."
  type        = string
  default     = null
}

variable "route53_zone_id" {
  description = "Route 53 zone for the SES records. Null uses the environment zone of the global stack."
  type        = string
  default     = null
}

# --- Common ---------------------------------------------------------------------

variable "log_retention_days" {
  description = "Retention in days for the logs of the HTTP API and its authorizer."
  type        = number
  default     = 30
}

variable "secret_recovery_window_days" {
  description = "Recovery window in days for a deleted secret. 0 deletes it immediately (disposable environments only)."
  type        = number
  default     = 30
}

variable "force_destroy_buckets" {
  description = "Allows deleting buckets with content (ALB logs, files, OpenObserve). Only for disposable environments. Staging and prod never allow it."
  type        = bool
  default     = false

  validation {
    condition     = !var.force_destroy_buckets || !contains(["staging", "prod"], var.environment)
    error_message = "force_destroy_buckets must be false in staging and prod."
  }
}

# --- Internal routing -------------------------------------------------------------

variable "services" {
  description = "Services of the environment by their contract name, one per directory under environments/<environment>/services: each gets a VPC Lattice service for its internal API."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for service in var.services : can(regex("^[a-z][a-z0-9-]{1,20}$", service))]) && length(distinct(var.services)) == length(var.services)
    error_message = "services are distinct service names in lowercase letters, digits and hyphens, 2 to 21 characters long."
  }

  validation {
    condition     = !anytrue(flatten([for service in var.services : [for other in var.services : startswith(other, "${service}-")]]))
    error_message = "No service may be named after another service followed by a hyphen: internal callers are told apart by the role name prefix <name_prefix>-<service>-, so tasks-archive would pass as tasks."
  }

  validation {
    condition     = alltrue([for service in var.services : length("${var.name_prefix}-${service}") <= 40 && !strcontains("${var.name_prefix}-${service}", "--") && !endswith(service, "-")])
    error_message = "Each VPC Lattice service is named <name_prefix>-<service>, which must be at most 40 characters long, with no double hyphen and no hyphen at the end."
  }

  validation {
    condition     = alltrue([for service in var.services : !can(regex("^(api|db|ecs|github|malware|mediaconvert|openobserve|partner|partners|rds|vpc)(-|$)", service))])
    error_message = "A service name cannot be api, db, ecs, github, malware, mediaconvert, openobserve, partner, partners, rds or vpc, nor start with one of them and a hyphen: the environment already has roles named <name_prefix>-<name>-*, and the caller pattern <name_prefix>-<service>-* of the internal API would admit them."
  }
}

variable "lambda_api_services" {
  description = "Services of services whose API runs on Lambda (api.runtime = \"lambda\" in their service-base tfvars). Their callers invoke the function <name_prefix>-<service>-api directly instead of calling it through VPC Lattice."
  type        = list(string)
  default     = []

  validation {
    condition     = alltrue([for service in var.lambda_api_services : contains(var.services, service)]) && length(distinct(var.lambda_api_services)) == length(var.lambda_api_services)
    error_message = "lambda_api_services are distinct entries of services."
  }
}
