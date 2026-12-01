variable "cloudfront_certificate_arn" {
  description = "ACM certificate in us-east-1 covering web_aliases and api_aliases. Null creates neither CloudFront nor WAF."
  type        = string
  default     = null
}

variable "web_aliases" {
  description = "Domains of the Flutter web distribution."
  type        = list(string)
  default     = []
}

variable "api_aliases" {
  description = "Domains of the API distribution."
  type        = list(string)
  default     = []
}

variable "route53_zone_id" {
  description = "Route 53 zone for the CloudFront records. Null leaves them uncreated."
  type        = string
  default     = null
}

variable "waf_block_mode" {
  description = "false makes the WAF only count: use it to tune rules before blocking."
  type        = bool
  default     = true
}

variable "content_security_policy" {
  description = "CSP of the Flutter web app. Null does not send it."
  type        = string
  default     = null
}

variable "access_logs_retention_days" {
  description = "Days the CloudFront access logs are kept."
  type        = number
  default     = 90

  validation {
    condition     = var.access_logs_retention_days >= 1
    error_message = "access_logs_retention_days must be at least 1."
  }
}

variable "force_destroy_buckets" {
  description = "Allows deleting the web and access log buckets with content. Only for disposable environments. Staging and prod never allow it."
  type        = bool
  default     = false

  validation {
    condition     = !var.force_destroy_buckets || !contains(["staging", "prod"], var.environment)
    error_message = "force_destroy_buckets must be false in staging and prod."
  }
}
