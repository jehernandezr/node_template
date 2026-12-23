variable "name_prefix" {
  description = "Prefix for the buckets, the Glue database, the Athena workgroup and the key. Buckets are named <name_prefix>-events-<aws_region>-<account> and <name_prefix>-athena-<aws_region>-<account>."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}[a-z0-9]$", var.name_prefix))
    error_message = "name_prefix must use lowercase letters, digits and hyphens, and be 3 to 22 characters long."
  }
}

variable "event_names" {
  description = "Names of the events the table projects as partitions (name=<event>), for example player.heartbeat. Athena only reads the names listed."
  type        = list(string)

  validation {
    condition     = length(var.event_names) > 0 && alltrue([for name in var.event_names : can(regex("^[a-z][a-z0-9_.]{1,63}$", name))])
    error_message = "Declare at least one event name of lowercase letters, digits, _ and ."
  }
}

variable "first_day" {
  description = "First day (yyyy-mm-dd) the dt partition projection covers."
  type        = string
  default     = "2025-01-01"

  validation {
    condition     = can(regex("^[0-9]{4}-[0-9]{2}-[0-9]{2}$", var.first_day))
    error_message = "first_day must be yyyy-mm-dd."
  }
}

variable "event_retention_days" {
  description = "Days the raw event batches are kept; they move to Intelligent-Tiering after 30."
  type        = number
  default     = 400

  validation {
    condition     = var.event_retention_days >= 31
    error_message = "event_retention_days must be at least 31."
  }
}

variable "result_retention_days" {
  description = "Days Athena query results are kept."
  type        = number
  default     = 7
}

variable "bytes_scanned_cutoff" {
  description = "Bytes a single query may scan before Athena cancels it, to cap the cost of a mistaken query."
  type        = number
  default     = 10737418240
}

variable "force_destroy" {
  description = "Allows deleting the buckets even if they have objects. Only for disposable environments."
  type        = bool
  default     = false
}

variable "tags" {
  description = "Additional tags for the module resources."
  type        = map(string)
  default     = {}
}
