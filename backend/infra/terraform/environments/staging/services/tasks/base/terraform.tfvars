region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "tasks"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# tasks consumes no queue: one worker without queue runs the outbox relay, the jobs and saga recovery.
workers = {
  jobs = {}
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice (ADR 0040).
environment_variables = {
  SEARCH_MODE                  = "text"
  SEARCH_LANGUAGE              = "spanish"
  TASKS_DELETED_RETENTION_DAYS = "30"
  TRUST_PROXY_HOPS             = "2"
}

# Secrets created outside this stack (variable name to ARN, with an optional JSON key).
secrets = {}

database_access = true
