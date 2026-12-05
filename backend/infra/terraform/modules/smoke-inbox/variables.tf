variable "name_prefix" {
  description = "Prefix for the rule set, topic, queue and key names."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}[a-z0-9]$", var.name_prefix))
    error_message = "name_prefix must use lowercase letters, digits and hyphens, and be 3 to 22 characters long."
  }
}

variable "domain" {
  description = "Domain that receives the test mail, for example smoke-inbox.dev.example.com. Use it for nothing else: every address of it lands in the queue."
  type        = string

  validation {
    condition     = can(regex("^([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,}$", var.domain))
    error_message = "domain must be a lowercase domain, for example smoke-inbox.dev.example.com."
  }
}

variable "route53_zone_id" {
  description = "Route 53 zone of the domain, where the module creates the verification and MX records."
  type        = string
}

variable "message_retention_seconds" {
  description = "How long the queue keeps a received email. A run reads its own mail within minutes."
  type        = number
  default     = 3600
}
