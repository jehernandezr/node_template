region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "webhooks"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# One worker for the outbox relay, the jobs and saga recovery. Give it the queue of the contract once the
# service consumes one: jobs = { queue = "webhooks-<queue>" }.
workers = {
  jobs = {}
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice.
environment_variables = {
}

# Secrets in Secrets Manager (variable name to ARN).
secrets = {}

database_access = true

# Secrets this stack generates once, without their values reaching the state.
generated_secrets = [
  "WEBHOOKS_DATA_KEY",
]
