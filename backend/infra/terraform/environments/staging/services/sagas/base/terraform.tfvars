region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "sagas"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# One worker per contract queue: each polls only the queue of its QUEUE_URL. It also runs the outbox relay, the
# jobs and saga recovery.
workers = {
  start = { queue = "sagas-start" }
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice.
environment_variables = {
  SAGAS_HOME_TENANT_ID = "018f0000-0000-7000-8000-0000000000a2"
}

# Secrets in Secrets Manager (variable name to ARN).
secrets = {}

database_access = true
