terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 6.0, < 7.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"
}

module "media_pipeline" {
  source = "../../modules/media-pipeline"

  name_prefix   = "nt-dev"
  force_destroy = true

  tags = { Environment = "dev" }
}

output "queue_arn" {
  value = module.media_pipeline.queue_arn
}
