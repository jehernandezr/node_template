region       = "us-east-1"
state_bucket = "node-template-staging-tfstate"

service_name = "agreements"

# API runtime and what it may use. The service stack runs it with the routes and sizes of its own tfvars.
api = { runtime = "fargate" }

# One worker consumes agreements-evidence (the evidence PDF of each acceptance, stored through files)
# and runs the outbox relay, the jobs and saga recovery.
workers = {
  evidence = { queue = "agreements-evidence" }
}

# Non-secret values.
# The INTERNAL_API_* variables come from service-base: calls signed with SigV4 through VPC Lattice.
environment_variables = {
}

# Secrets in Secrets Manager (variable name to ARN).
secrets = {}

database_access = true
