region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "files"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate", files_access = true }

# The contract has no queue: one worker that consumes nothing runs the outbox relay and the jobs.
workers = {
  storage = { queue = "files-storage", files_access = true }
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice.
environment_variables = {
  FILES_STORAGE = "s3"
}

# Secrets in Secrets Manager (variable name to ARN).
secrets = {}

database_access = true
