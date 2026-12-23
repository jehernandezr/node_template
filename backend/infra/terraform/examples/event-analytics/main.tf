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

module "event_analytics" {
  source = "../../modules/event-analytics"

  name_prefix   = "nt-dev"
  event_names   = ["player.heartbeat", "video.play"]
  force_destroy = true

  tags = { Environment = "dev" }
}

output "workgroup" {
  value = module.event_analytics.workgroup
}
