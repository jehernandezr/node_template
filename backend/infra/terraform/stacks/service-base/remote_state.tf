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
  platform_defaults = {
    alarm_topic_arn = null
    ecs_cluster     = null
    observability   = null
    http_api        = null
    api_alb         = null
    realtime_alb    = null
    files_bucket    = null
    ses             = null
    lattice         = null

    internal_service_urls = {}
    internal_services     = {}

    compute_logs_kms_key_arn = null
  }

  remote_state_config = { bucket = var.state_bucket, region = coalesce(var.state_region, var.region) }

  network = data.terraform_remote_state.network.outputs
  # Terraform does not store null outputs in the state: they are filled in with null.
  platform  = merge(local.platform_defaults, data.terraform_remote_state.platform.outputs)
  data      = data.terraform_remote_state.data.outputs
  messaging = data.terraform_remote_state.messaging.outputs
  service   = local.service_state_exists ? data.terraform_remote_state.service[0].outputs : local.service_defaults
  previous  = local.service_base_state_exists ? data.terraform_remote_state.service_base[0].outputs : local.service_base_defaults

  service_state_key      = "${var.region}/services/${var.service_name}/terraform.tfstate"
  service_base_state_key = "${var.region}/services/${var.service_name}/base/terraform.tfstate"

  # terraform_remote_state fails on a state that does not exist, whatever its defaults, so the two states of this
  # service are read only once they are in the bucket.
  service_states            = data.aws_s3_objects.service_states.keys
  service_state_exists      = contains(local.service_states, local.service_state_key)
  service_base_state_exists = contains(local.service_states, local.service_base_state_key)
  service_defaults          = { components = [], service_name = null }
  service_base_defaults     = { service_applied = false }
}

data "aws_s3_objects" "service_states" {
  bucket = var.state_bucket
  prefix = "${var.region}/services/${var.service_name}/"
  region = coalesce(var.state_region, var.region)
}

data "terraform_remote_state" "network" {
  backend = "s3"
  config  = merge(local.remote_state_config, { key = "${var.region}/network/terraform.tfstate" })
}

data "terraform_remote_state" "platform" {
  backend = "s3"
  config  = merge(local.remote_state_config, { key = "${var.region}/platform/terraform.tfstate" })
}

data "terraform_remote_state" "data" {
  backend = "s3"
  config  = merge(local.remote_state_config, { key = "${var.region}/data/terraform.tfstate" })
}

data "terraform_remote_state" "messaging" {
  backend = "s3"
  config  = merge(local.remote_state_config, { key = "${var.region}/messaging/terraform.tfstate" })
}

# The service stack of this same service, applied after this one. Before its first apply it has no state, and
# the defaults say it runs nothing and name no service.
data "terraform_remote_state" "service" {
  count = local.service_state_exists ? 1 : 0

  backend  = "s3"
  config   = merge(local.remote_state_config, { key = local.service_state_key })
  defaults = local.service_defaults
}

# The last apply of this stack: it records whether it found the service state, so a later plan that no longer
# finds it fails instead of reading an empty list of running components. Before the first apply it has no state.
data "terraform_remote_state" "service_base" {
  count = local.service_base_state_exists ? 1 : 0

  backend  = "s3"
  config   = merge(local.remote_state_config, { key = local.service_base_state_key })
  defaults = local.service_base_defaults
}
