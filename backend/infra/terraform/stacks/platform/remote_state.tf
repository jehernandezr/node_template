variable "state_bucket" {
  description = "S3 bucket with the environment states. Keys are <region>/<stack>/terraform.tfstate."
  type        = string
}

variable "state_region" {
  description = "Region of the state bucket. Null uses the stack region."
  type        = string
  default     = null
}

locals {
  remote_state_config = { bucket = var.state_bucket, region = coalesce(var.state_region, var.region) }
}

# Without compute there is no network to read.
data "terraform_remote_state" "network" {
  count = var.compute_enabled ? 1 : 0

  backend = "s3"
  config  = merge(local.remote_state_config, { key = "${var.region}/network/terraform.tfstate" })
}
