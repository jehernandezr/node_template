# Bucket with versioning and encryption, created once per environment (see README).
bucket       = "node-template-prod-tfstate"
key          = "us-east-1/services/webhooks/base/terraform.tfstate"
region       = "us-east-1"
use_lockfile = true
