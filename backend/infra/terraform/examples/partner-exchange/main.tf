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

module "partner_exchange" {
  source = "../../modules/partner-exchange"

  name_prefix   = "nt-dev"
  force_destroy = true

  partners = {
    bank-sandbox = {
      ssh_public_keys = ["ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExamplePublicKeyOfTheBankSandboxOnly0000000 bank-sandbox"]
    }
  }

  tags = { Environment = "dev" }
}

output "endpoint" {
  value = module.partner_exchange.endpoint
}

output "bucket_id" {
  value = module.partner_exchange.bucket_id
}
