variable "name_prefix" {
  description = "Prefix for the server, the bucket, the roles and the key. The bucket is named <name_prefix>-partners-<aws_region>-<account>."
  type        = string

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}[a-z0-9]$", var.name_prefix))
    error_message = "name_prefix must use lowercase letters, digits and hyphens, and be 3 to 22 characters long."
  }
}

variable "partners" {
  description = "Partners that exchange files over SFTP, by name: the public SSH keys they sign in with. Each partner sees only partners/<name>/ of the bucket as its root."
  type = map(object({
    ssh_public_keys = list(string)
  }))

  validation {
    condition     = alltrue([for name, partner in var.partners : can(regex("^[a-z][a-z0-9-]{2,31}$", name)) && length(partner.ssh_public_keys) > 0])
    error_message = "Partner names use lowercase letters, digits and hyphens (3 to 32 characters) and each partner declares at least one public key."
  }
}

variable "allowed_cidrs" {
  description = "Source CIDRs allowed to reach the SFTP endpoint. Empty keeps the server open to any address, which only suits a sandbox."
  type        = list(string)
  default     = []
}

variable "vpc" {
  description = "VPC endpoint of the server: VPC, public subnets with their Elastic IP allocations, so partners allow-list fixed addresses. Null exposes the public service endpoint."
  type = object({
    vpc_id         = string
    subnet_ids     = list(string)
    allocation_ids = list(string)
  })
  default = null
}

variable "security_policy_name" {
  description = "Transfer Family security policy: the SSH ciphers, key exchanges and MACs the server accepts."
  type        = string
  default     = "TransferSecurityPolicy-2024-01"
}

variable "processed_expiration_days" {
  description = "Days after which files under the processed/ folder of every partner expire."
  type        = number
  default     = 400

  validation {
    condition     = var.processed_expiration_days >= 1
    error_message = "processed_expiration_days must be at least 1."
  }
}

variable "log_retention_days" {
  description = "Days the server's session log is kept."
  type        = number
  default     = 400
}

variable "force_destroy" {
  description = "Allows deleting the bucket even if it has objects. Only for disposable environments."
  type        = bool
  default     = false
}

variable "permissions_boundary" {
  description = "Permissions boundary of the roles the module creates. The deploy role creates roles only with the pipeline boundary."
  type        = string
  default     = null
}

variable "tags" {
  description = "Additional tags for the module resources."
  type        = map(string)
  default     = {}
}
