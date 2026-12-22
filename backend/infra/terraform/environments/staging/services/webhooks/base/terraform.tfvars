region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "webhooks"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# One worker consumes webhooks-events (the tasks and files events tenants receive), sends the due deliveries
# and runs the outbox relay, the other jobs and saga recovery.
workers = {
  events = { queue = "webhooks-events" }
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
