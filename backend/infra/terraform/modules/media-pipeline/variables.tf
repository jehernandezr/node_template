variable "name_prefix" {
  description = "Prefix of the bucket, the MediaConvert role and queue. The bucket is named <name_prefix>-media-<aws_region>-<account>."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}[a-z0-9]$", var.name_prefix))
    error_message = "name_prefix must use lowercase letters, digits and hyphens, and be 3 to 22 characters long."
  }
}

variable "upload_retention_days" {
  description = "Days an original upload under uploads/ is kept after it is transcoded; the renditions under videos/ are kept."
  type        = number
  default     = 30

  validation {
    condition     = var.upload_retention_days >= 1
    error_message = "upload_retention_days must be at least 1."
  }
}

variable "cloudfront_distribution_arn" {
  description = "ARN of the CloudFront distribution that serves videos/ with signed cookies, or null while there is none."
  type        = string
  default     = null
}

variable "force_destroy" {
  description = "Allows deleting the bucket even if it has objects. Only for disposable environments."
  type        = bool
  default     = false
}

variable "permissions_boundary" {
  description = "ARN of the permission boundary of the MediaConvert role: the boundary of the pipeline roles, which lets the deploy role create a role only with it. Null attaches none."
  type        = string
  default     = null
}

variable "tags" {
  description = "Additional tags for the module resources."
  type        = map(string)
  default     = {}
}
