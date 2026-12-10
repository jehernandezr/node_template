terraform {
  required_version = ">= 1.11"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 6.0, < 7.0"
    }
  }

  # One state per service: environments/<environment>/services/<service>/backend.tfvars
  # sets the key <region>/services/<service>/terraform.tfstate.
  backend "s3" {}
}

provider "aws" {
  region = var.region

  default_tags {
    tags = merge(local.common_tags, { Stack = "service", Service = var.service_name })
  }
}
